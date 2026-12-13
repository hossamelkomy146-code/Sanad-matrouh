import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  HeartPulse,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  PauseCircle,
  PlayCircle,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  XCircle,
  Edit3,
} from 'lucide-react';
import {
  collection,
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
  APARTMENT_AREAS_LIST,
  HOME_CARE_SERVICES_META,
  HOME_CARE_STATUS_META,
  HomeCareNurseProvider,
  HomeCareRequest,
  HomeCareServiceType,
  HomeCareStatus,
  SERVICE_PROVIDER_STATUS_META,
  UserProfile,
} from '../types';
import { formatEGP } from '../utils/pricing';
import { sendSanadNotification } from '../utils/sanadNotifications';
import { ProviderCollectionBadge } from './ProviderCollectionBadge';

interface HomeCareNursePortalPanelProps {
  userSignedIn: boolean;
  userUid: string | null;
  userProfile: UserProfile | null;
  onRequireAuth: () => void;
}

const SERVICE_LABEL_MAP: Record<HomeCareServiceType, string> = Object.fromEntries(
  HOME_CARE_SERVICES_META.map((s) => [s.id, s.labelAr])
) as Record<HomeCareServiceType, string>;

function toWhatsappHref(phone: string, text: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  if (!digits) return '#';
  const normalized = digits.startsWith('20')
    ? digits
    : digits.startsWith('0')
      ? `2${digits}`
      : `20${digits}`;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

function toMs(val: unknown): number {
  if (!val || typeof val !== 'object') return 0;
  if ('toMillis' in val && typeof (val as { toMillis: unknown }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  if ('seconds' in val && typeof (val as { seconds: unknown }).seconds === 'number') {
    return (val as { seconds: number }).seconds * 1000;
  }
  return 0;
}

export function HomeCareNursePortalPanel({
  userSignedIn,
  userUid,
  userProfile,
  onRequireAuth,
}: HomeCareNursePortalPanelProps) {
  const [myProfile, setMyProfile] = useState<HomeCareNurseProvider | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [assignedRequests, setAssignedRequests] = useState<HomeCareRequest[]>([]);
  const [loadingRequests, setLoadingRequests] = useState(false);

  const [editingProfile, setEditingProfile] = useState(false);
  const [fullName, setFullName] = useState(userProfile?.fullName || '');
  const [gender, setGender] = useState<'male' | 'female'>('female');
  const [phone, setPhone] = useState(userProfile?.phone || '');
  const [qualification, setQualification] = useState('بكالوريوس تمريض معتمد');
  const [yearsExperience, setYearsExperience] = useState('3');
  const [specialties, setSpecialties] = useState<HomeCareServiceType[]>([
    'injection',
    'iv_drip',
    'vitals_check',
  ]);
  const [coverageArea, setCoverageArea] = useState(
    APARTMENT_AREAS_LIST[7] || 'مرسى مطروح بالكامل'
  );
  const [bioNote, setBioNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (userProfile) {
      setFullName((prev) => prev || userProfile.fullName || '');
      setPhone((prev) => prev || userProfile.phone || '');
    }
  }, [userProfile]);

  useEffect(() => {
    if (!userSignedIn || !userUid) {
      setMyProfile(null);
      setAssignedRequests([]);
      return;
    }

    setLoadingProfile(true);
    const unsubProfile = onSnapshot(
      query(collection(db, 'homeCareNurses'), where('uid', '==', userUid)),
      (snap) => {
        const docSnap = snap.docs[0];
        if (docSnap) {
          const data = { id: docSnap.id, ...(docSnap.data() as Omit<HomeCareNurseProvider, 'id'>) };
          setMyProfile(data);
        } else {
          setMyProfile(null);
        }
        setLoadingProfile(false);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'homeCareNurses');
        setLoadingProfile(false);
      }
    );

    setLoadingRequests(true);
    const unsubReqs = onSnapshot(
      query(collection(db, 'homeCareRequests'), where('assignedNurseUid', '==', userUid)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<HomeCareRequest, 'id'>) }))
          .sort((a, b) => toMs(b.updatedAt || b.createdAt) - toMs(a.updatedAt || a.createdAt));
        setAssignedRequests(list);
        setLoadingRequests(false);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'homeCareRequests');
        setLoadingRequests(false);
      }
    );

    return () => {
      unsubProfile();
      unsubReqs();
    };
  }, [userSignedIn, userUid]);

  const activeAssignedCount = useMemo(
    () =>
      assignedRequests.filter((r) =>
        ['assigned', 'on_the_way', 'arrived'].includes(r.status)
      ).length,
    [assignedRequests]
  );

  const completedNetEarnings = useMemo(
    () =>
      assignedRequests
        .filter((r) => r.status === 'completed')
        .reduce((sum, r) => sum + (Number(r.nurseNetPriceEgp) || 0), 0),
    [assignedRequests]
  );

  const openEditProfile = () => {
    if (!myProfile) return;
    setFullName(myProfile.fullName);
    setGender(myProfile.gender);
    setPhone(myProfile.phone);
    setQualification(myProfile.qualification);
    setYearsExperience(String(myProfile.yearsExperience));
    setSpecialties(myProfile.specialties);
    setCoverageArea(myProfile.coverageArea);
    setBioNote(myProfile.bioNote);
    setEditingProfile(true);
    setFeedback(null);
  };

  const toggleSpecialty = (spec: HomeCareServiceType) => {
    setSpecialties((prev) =>
      prev.includes(spec)
        ? prev.length === 1
          ? prev
          : prev.filter((x) => x !== spec)
        : [...prev, spec]
    );
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!userSignedIn || !userUid) {
      onRequireAuth();
      return;
    }

    const cleanName = fullName.trim().slice(0, 120);
    const cleanPhone = phone.trim().slice(0, 25);
    const cleanQual = qualification.trim().slice(0, 140);
    const cleanArea = coverageArea.trim().slice(0, 160);
    const cleanBio = bioNote.trim().slice(0, 300);
    const expNum = Math.max(0, Math.min(60, Math.round(Number(yearsExperience) || 0)));

    if (cleanName.length < 2) {
      setFeedback({ type: 'error', text: 'يرجى كتابة الاسم الكامل بشكل صحيح.' });
      return;
    }
    if (cleanPhone.length < 8) {
      setFeedback({ type: 'error', text: 'يرجى إدخال رقم هاتف صحيح للتواصل السريع.' });
      return;
    }
    if (cleanQual.length < 2 || cleanArea.length < 2) {
      setFeedback({ type: 'error', text: 'يرجى استكمال المؤهل التمريضي ونطاق التغطية في مطروح.' });
      return;
    }

    setSaving(true);
    try {
      if (myProfile) {
        await updateDoc(doc(db, 'homeCareNurses', myProfile.id), {
          fullName: cleanName,
          gender,
          phone: cleanPhone,
          qualification: cleanQual,
          yearsExperience: expNum,
          specialties,
          coverageArea: cleanArea,
          bioNote: cleanBio,
          updatedAt: serverTimestamp(),
        });
        setEditingProfile(false);
        setFeedback({ type: 'success', text: 'تم تحديث بيانات ملفك التمريضي بنجاح.' });
      } else {
        const providerId = `nurse_${userUid}`;
        await setDoc(doc(db, 'homeCareNurses', providerId), {
          uid: userUid,
          fullName: cleanName,
          gender,
          phone: cleanPhone,
          qualification: cleanQual,
          yearsExperience: expNum,
          specialties,
          coverageArea: cleanArea,
          bioNote: cleanBio,
          available: true,
          status: 'pending',
          rejectionReason: '',
          reviewedByName: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        void sendSanadNotification({
          recipientScope: 'sanad_home_care',
          senderUid: userUid,
          category: 'home_care',
          title: 'طلب انضمام ممرض/ة جديد',
          body: `تقدّم ${cleanName} (${cleanQual}) للانضمام لبوابة ممرضي سند العلاج المنزلي — يرجى المراجعة والاعتماد.`,
          targetPage: 'sanad_home_care',
          targetTab: 'supervisor',
          refId: providerId,
        });
        setFeedback({
          type: 'success',
          text: 'تم إرسال طلب انضمامك بنجاح! سيقوم مشرف سند العلاج المنزلي بمراجعته وتفعيل حسابك قريباً.',
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'homeCareNurses');
      setFeedback({ type: 'error', text: 'تعذر حفظ البيانات حالياً. يرجى المحاولة مرة أخرى.' });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAvailable = async () => {
    if (!myProfile) return;
    setBusyId(myProfile.id);
    try {
      await updateDoc(doc(db, 'homeCareNurses', myProfile.id), {
        available: !myProfile.available,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `homeCareNurses/${myProfile.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleAdvanceVisitStatus = async (req: HomeCareRequest, nextStatus: HomeCareStatus) => {
    if (!userUid) return;
    setBusyId(req.id);
    try {
      await updateDoc(doc(db, 'homeCareRequests', req.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      const nurseLabel = myProfile?.fullName || req.assignedNurseName || 'الممرض المختص';
      const statusText =
        nextStatus === 'on_the_way'
          ? `الممرض ${nurseLabel} تحرك الآن في طريقه إلى عنوانك للطلب #${req.requestNumber}.`
          : nextStatus === 'arrived'
            ? `وصل ${nurseLabel} إلى المنزل الآن لتنفيذ خدمة الطلب #${req.requestNumber}.`
            : `تم تنفيذ زيارة التمريض المنزلي للطلب #${req.requestNumber} بنجاح. نتمنى لكم دوام الصحة ويمكنك تقييم الخدمة الآن.`;

      void sendSanadNotification({
        recipientUid: req.customerId,
        senderUid: userUid,
        category: 'home_care',
        title: `تحديث زيارة العلاج المنزلي #${req.requestNumber}`,
        body: statusText,
        targetPage: 'sanad_home_care',
        targetTab: 'my_requests',
        refId: req.id,
      });

      void sendSanadNotification({
        recipientScope: 'sanad_home_care',
        senderUid: userUid,
        category: 'home_care',
        title: `تحديث من الممرض — #${req.requestNumber}`,
        body: `قام ${nurseLabel} بتحديث حالة الطلب #${req.requestNumber} إلى: ${HOME_CARE_STATUS_META[nextStatus].labelAr}.`,
        targetPage: 'sanad_home_care',
        targetTab: 'supervisor',
        refId: req.id,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `homeCareRequests/${req.id}`);
    } finally {
      setBusyId(null);
    }
  };

  if (!userSignedIn) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3">
        <Stethoscope className="w-10 h-10 text-[#0F766E] mx-auto" />
        <h3 className="text-base font-extrabold text-[#13202C]">بوابة الممرضين والممرضات — سند</h3>
        <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
          سجّل دخولك للانضمام إلى فريق «سند العلاج المنزلي» في مرسى مطروح، واستلام الزيارات المسندة إليك وتحديث حالة الزيارة مباشرة.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="px-5 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-extrabold cursor-pointer"
        >
          تسجيل الدخول / إنشاء حساب
        </button>
      </div>
    );
  }

  if (loadingProfile) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
        جاري تحميل بيانات بوابة الممرضين...
      </div>
    );
  }

  const showRegistrationForm = !myProfile || editingProfile;

  return (
    <div className="space-y-5">
      {feedback && (
        <div
          className={`rounded-xl px-4 py-3 text-xs font-bold border ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Provider Profile Summary Card */}
      {myProfile && !editingProfile && (
        <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-extrabold text-[#13202C]">{myProfile.fullName}</h2>
                <span
                  className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-extrabold ${SERVICE_PROVIDER_STATUS_META[myProfile.status].bgClass} ${SERVICE_PROVIDER_STATUS_META[myProfile.status].textClass}`}
                >
                  {SERVICE_PROVIDER_STATUS_META[myProfile.status].labelAr}
                </span>
              </div>
              <p className="text-xs text-slate-600">
                {myProfile.qualification} · خبرة {myProfile.yearsExperience} سنوات · {myProfile.coverageArea}
              </p>
              {myProfile.status === 'rejected' && myProfile.rejectionReason && (
                <p className="text-xs text-rose-700 font-semibold">
                  سبب الرفض: {myProfile.rejectionReason}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {myProfile.status === 'approved' && (
                <button
                  type="button"
                  disabled={busyId === myProfile.id}
                  onClick={handleToggleAvailable}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border cursor-pointer ${
                    myProfile.available
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-slate-100 text-slate-600 border-slate-300'
                  }`}
                >
                  {myProfile.available ? (
                    <>
                      <PlayCircle className="w-3.5 h-3.5" />
                      <span>متاح لاستلام زيارات</span>
                    </>
                  ) : (
                    <>
                      <PauseCircle className="w-3.5 h-3.5" />
                      <span>غير متاح مؤقتاً</span>
                    </>
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={openEditProfile}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#13202C] text-xs font-bold cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>تعديل بياناتي</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-2 border-t border-slate-100">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] text-slate-500 font-semibold">زيارات نشطة الآن</div>
              <div className="text-lg font-extrabold text-[#13202C] font-mono-nums mt-0.5">
                {activeAssignedCount}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] text-slate-500 font-semibold">إجمالي الزيارات</div>
              <div className="text-lg font-extrabold text-[#13202C] font-mono-nums mt-0.5">
                {assignedRequests.length}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
              <div className="text-[11px] text-emerald-800 font-semibold">صافي مستحقاتك المكتملة</div>
              <div className="text-lg font-extrabold text-emerald-900 font-mono-nums mt-0.5">
                {formatEGP(completedNetEarnings)}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Registration / Edit Form */}
      {showRegistrationForm && (
        <form
          onSubmit={handleSaveProfile}
          className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-extrabold text-[#13202C]">
                {myProfile ? 'تحديث بيانات ملف الممرض/ة' : 'التسجيل كممرض أو ممرضة في «سند العلاج المنزلي»'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                بعد اعتمادك من مشرف الخدمة، ستصلك الطلبات المسندة إليك مباشرة مع إمكانية تحديث حالة الزيارة لحظياً.
              </p>
            </div>
            {myProfile && (
              <button
                type="button"
                onClick={() => setEditingProfile(false)}
                className="text-xs font-bold text-slate-500 hover:text-[#13202C] cursor-pointer"
              >
                إلغاء
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#13202C] mb-1">الاسم الكامل *</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="مثال: أ. سارة محمود — أخصائية تمريض"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#13202C] mb-1">النوع *</label>
              <div className="grid grid-cols-2 gap-2">
                {(['female', 'male'] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGender(g)}
                    className={`py-2.5 rounded-xl border text-xs font-bold cursor-pointer ${
                      gender === g
                        ? 'bg-[#0F766E] text-white border-[#0F766E]'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    {g === 'female' ? 'ممرضة (سيدة)' : 'ممرض (رجل)'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#13202C] mb-1">رقم الهاتف / واتساب *</label>
              <input
                type="tel"
                required
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="010xxxxxxxx"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-left"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#13202C] mb-1">المؤهل / الترخيص التمريضي *</label>
              <input
                type="text"
                required
                value={qualification}
                onChange={(e) => setQualification(e.target.value)}
                placeholder="مثال: بكالوريوس تمريض / معهد فني تمريض"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#13202C] mb-1">سنوات الخبرة</label>
              <input
                type="number"
                min={0}
                max={60}
                value={yearsExperience}
                onChange={(e) => setYearsExperience(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#13202C] mb-1">نطاق التغطية في مطروح *</label>
              <input
                type="text"
                required
                value={coverageArea}
                onChange={(e) => setCoverageArea(e.target.value)}
                placeholder="مثال: وسط البلد، علم الروم، باب البحر، الكورنيش"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#13202C] mb-1.5">الخدمات التي تقدمها *</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {HOME_CARE_SERVICES_META.map((svc) => {
                const active = specialties.includes(svc.id);
                return (
                  <button
                    key={svc.id}
                    type="button"
                    onClick={() => toggleSpecialty(svc.id)}
                    className={`p-2.5 rounded-xl border text-right text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? 'bg-teal-50 border-[#0F766E] text-[#0F766E]'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    {active ? '✓ ' : ''}
                    {svc.labelAr}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#13202C] mb-1">نبذة أو ملاحظات إضافية (اختياري)</label>
            <textarea
              rows={2}
              maxLength={300}
              value={bioNote}
              onChange={(e) => setBioNote(e.target.value)}
              placeholder="مثال: خبرة في رعاية كبار السن وغيار ما بعد العمليات ومتاح طوارئ مسائية"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
          >
            {saving
              ? 'جاري الحفظ...'
              : myProfile
                ? 'حفظ تعديلات الملف'
                : 'إرسال طلب الانضمام للاعتماد'}
          </button>
        </form>
      )}

      {/* Assigned Visits List */}
      {myProfile && myProfile.status === 'approved' && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-[#13202C] flex items-center gap-1.5">
              <HeartPulse className="w-4 h-4 text-[#0F766E]" />
              <span>الزيارات المسندة إليك ({assignedRequests.length})</span>
            </h3>
          </div>

          {loadingRequests ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-xs text-slate-500">
              جاري تحميل الزيارات المسندة...
            </div>
          ) : assignedRequests.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-7 text-center text-xs text-slate-500">
              لا توجد زيارات مسندة إليك حالياً. بمجرد تعيينك على طلب جديد سيصلك إشعار فوري هنا وفي جرس التنبيهات.
            </div>
          ) : (
            <div className="space-y-3">
              {assignedRequests.map((req) => {
                const stMeta = HOME_CARE_STATUS_META[req.status];
                const isBusy = busyId === req.id;
                return (
                  <article
                    key={req.id}
                    className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono font-extrabold text-[#13202C]">
                            #{req.requestNumber}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${stMeta.bgClass} ${stMeta.textClass}`}
                          >
                            {stMeta.labelAr}
                          </span>
                          {req.urgency === 'asap' && (
                            <span className="px-2 py-0.5 rounded-md bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-bold">
                              عاجل الآن
                            </span>
                          )}
                        </div>
                        <div className="text-sm font-extrabold text-[#13202C]">
                          المريض: {req.patientName} ({req.patientAge} سنة)
                        </div>
                        <div className="text-xs text-slate-600 flex flex-wrap items-center gap-3">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-[#0F766E]" />
                            {req.cityArea} — {req.addressDetails}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                            {req.scheduledDate} · {req.scheduledTime}
                          </span>
                        </div>
                      </div>

                      <div className="text-left">
                        <div className="text-[11px] text-slate-500">صافي مستحقك</div>
                        <div className="text-base font-extrabold text-emerald-700 font-mono-nums">
                          {formatEGP(req.nurseNetPriceEgp)}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <ProviderCollectionBadge
                        paymentMethod={req.paymentMethod}
                        amountEgp={req.customerTotalEgp}
                        serviceType="home_care"
                        requestId={req.id}
                      />
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {req.serviceTypes.map((st) => (
                        <span
                          key={st}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 text-[#13202C] text-[11px] font-bold"
                        >
                          {SERVICE_LABEL_MAP[st] || st}
                        </span>
                      ))}
                    </div>

                    {req.medicalNotes && (
                      <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-amber-950">
                        <span className="font-bold">ملاحظات طبية: </span>
                        {req.medicalNotes}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                      <div className="flex flex-wrap items-center gap-2">
                        <a
                          href={`tel:${req.customerPhone}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#13202C] text-xs font-bold"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>اتصال بالعميل</span>
                        </a>
                        <a
                          href={toWhatsappHref(
                            req.customerPhone,
                            `مرحباً، أنا ${myProfile.fullName} من سند العلاج المنزلي بخصوص الطلب #${req.requestNumber}`
                          )}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>واتساب</span>
                        </a>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {req.status === 'assigned' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleAdvanceVisitStatus(req, 'on_the_way')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                          >
                            <Navigation className="w-3.5 h-3.5" />
                            <span>تحركت في الطريق</span>
                          </button>
                        )}
                        {(req.status === 'assigned' || req.status === 'on_the_way') && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleAdvanceVisitStatus(req, 'arrived')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            <span>وصلت للمنزل</span>
                          </button>
                        )}
                        {(req.status === 'on_the_way' || req.status === 'arrived' || req.status === 'assigned') && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleAdvanceVisitStatus(req, 'completed')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>تم تنفيذ الزيارة</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

interface SupervisorNursesApprovalPanelProps {
  nurses: HomeCareNurseProvider[];
  supervisorUid: string | null;
  supervisorName: string;
}

export function SupervisorNursesApprovalPanel({
  nurses,
  supervisorUid,
  supervisorName,
}: SupervisorNursesApprovalPanelProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectDrafts, setRejectDrafts] = useState<Record<string, string>>({});

  const handleSetStatus = async (
    nurse: HomeCareNurseProvider,
    status: 'approved' | 'rejected' | 'suspended'
  ) => {
    setBusyId(nurse.id);
    try {
      const reason = status === 'rejected' ? (rejectDrafts[nurse.id] || '').trim().slice(0, 250) : '';
      await updateDoc(doc(db, 'homeCareNurses', nurse.id), {
        status,
        rejectionReason: reason,
        reviewedByName: (supervisorName || 'مشرف العلاج المنزلي').slice(0, 120),
        updatedAt: serverTimestamp(),
      });
      if (supervisorUid) {
        void sendSanadNotification({
          recipientUid: nurse.uid,
          senderUid: supervisorUid,
          category: 'home_care',
          title:
            status === 'approved'
              ? 'تم اعتماد حسابك في بوابة ممرضي سند'
              : status === 'rejected'
                ? 'تحديث بخصوص طلب الانضمام للتمريض'
                : 'تم إيقاف حساب الممرض مؤقتاً',
          body:
            status === 'approved'
              ? `مبروك يا ${nurse.fullName}! تم تفعيل حسابك ويمكنك الآن استقبال زيارات سند العلاج المنزلي مباشرة.`
              : status === 'rejected'
                ? `نعتذر، لم يتم اعتماد الطلب حالياً${reason ? `: ${reason}` : '.'}`
                : 'تم إيقاف حسابك مؤقتاً من قِبل مشرف الخدمة. يرجى التواصل مع الإدارة.',
          targetPage: 'sanad_home_care',
          targetTab: 'provider_portal',
          refId: nurse.id,
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `homeCareNurses/${nurse.id}`);
    } finally {
      setBusyId(null);
    }
  };

  if (nurses.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
        لا توجد طلبات انضمام ممرضين أو ممرضات مسجلة حتى الآن.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {nurses.map((nurse) => {
        const meta = SERVICE_PROVIDER_STATUS_META[nurse.status];
        const isBusy = busyId === nurse.id;
        return (
          <div
            key={nurse.id}
            className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-extrabold text-[#13202C]">{nurse.fullName}</span>
                  <span
                    className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${meta.bgClass} ${meta.textClass}`}
                  >
                    {meta.labelAr}
                  </span>
                  <span className="text-[11px] font-bold text-slate-500">
                    {nurse.gender === 'female' ? 'ممرضة' : 'ممرض'} · {nurse.yearsExperience} سنوات خبرة
                  </span>
                </div>
                <div className="text-xs text-slate-600">
                  {nurse.qualification} · {nurse.coverageArea} · هاتف: <span dir="ltr">{nurse.phone}</span>
                </div>
                {nurse.bioNote && (
                  <p className="text-xs text-slate-500">{nurse.bioNote}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {nurse.status !== 'approved' && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleSetStatus(nurse, 'approved')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>اعتماد وتفعيل</span>
                  </button>
                )}
                {nurse.status === 'approved' && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleSetStatus(nurse, 'suspended')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    <PauseCircle className="w-3.5 h-3.5" />
                    <span>إيقاف مؤقت</span>
                  </button>
                )}
                {nurse.status !== 'rejected' && (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={rejectDrafts[nurse.id] || ''}
                      onChange={(e) =>
                        setRejectDrafts((prev) => ({ ...prev, [nurse.id]: e.target.value }))
                      }
                      placeholder="سبب الرفض (اختياري)"
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs w-36"
                    />
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleSetStatus(nurse, 'rejected')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>رفض</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
