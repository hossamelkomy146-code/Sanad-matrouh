import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Camera,
  CheckCircle2,
  Clock,
  Edit3,
  MapPin,
  MessageCircle,
  Navigation,
  PauseCircle,
  Phone,
  PlayCircle,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  XCircle,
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
  CLEANING_PACKAGES_META,
  CLEANING_STATUS_META,
  CleaningPackageType,
  CleaningRequest,
  CleaningStatus,
  CleaningTeamProvider,
  SERVICE_PROVIDER_STATUS_META,
  UserProfile,
} from '../types';
import { compressImageFileToDataUrl } from '../utils/imageUpload';
import { formatEGP } from '../utils/pricing';
import { sendSanadNotification } from '../utils/sanadNotifications';
import { ProviderCollectionBadge } from './ProviderCollectionBadge';

interface CleaningTeamPortalPanelProps {
  userSignedIn: boolean;
  userUid: string | null;
  userProfile: UserProfile | null;
  onRequireAuth: () => void;
}

const PACKAGE_TITLE_MAP: Record<CleaningPackageType, string> = Object.fromEntries(
  CLEANING_PACKAGES_META.map((p) => [p.id, p.titleAr])
) as Record<CleaningPackageType, string>;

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

export function CleaningTeamPortalPanel({
  userSignedIn,
  userUid,
  userProfile,
  onRequireAuth,
}: CleaningTeamPortalPanelProps) {
  const [myTeam, setMyTeam] = useState<CleaningTeamProvider | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [assignedJobs, setAssignedJobs] = useState<CleaningRequest[]>([]);
  const [loadingJobs, setLoadingJobs] = useState(false);

  const [editingProfile, setEditingProfile] = useState(false);
  const [teamName, setTeamName] = useState('');
  const [leadName, setLeadName] = useState(userProfile?.fullName || '');
  const [phone, setPhone] = useState(userProfile?.phone || '');
  const [teamSize, setTeamSize] = useState('3');
  const [packages, setPackages] = useState<CleaningPackageType[]>(['checkout', 'hourly', 'deep']);
  const [providesSupplies, setProvidesSupplies] = useState(true);
  const [coverageArea, setCoverageArea] = useState(
    APARTMENT_AREAS_LIST[7] || 'مرسى مطروح بالكامل'
  );
  const [bioNote, setBioNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [uploadingPhotoForId, setUploadingPhotoForId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (userProfile) {
      setLeadName((prev) => prev || userProfile.fullName || '');
      setPhone((prev) => prev || userProfile.phone || '');
    }
  }, [userProfile]);

  useEffect(() => {
    if (!userSignedIn || !userUid) {
      setMyTeam(null);
      setAssignedJobs([]);
      return;
    }

    setLoadingProfile(true);
    const unsubProfile = onSnapshot(
      query(collection(db, 'cleaningProviders'), where('uid', '==', userUid)),
      (snap) => {
        const docSnap = snap.docs[0];
        if (docSnap) {
          setMyTeam({ id: docSnap.id, ...(docSnap.data() as Omit<CleaningTeamProvider, 'id'>) });
        } else {
          setMyTeam(null);
        }
        setLoadingProfile(false);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'cleaningProviders');
        setLoadingProfile(false);
      }
    );

    setLoadingJobs(true);
    const unsubJobs = onSnapshot(
      query(collection(db, 'cleaningRequests'), where('assignedProviderUid', '==', userUid)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CleaningRequest, 'id'>) }))
          .sort((a, b) => toMs(b.updatedAt || b.createdAt) - toMs(a.updatedAt || a.createdAt));
        setAssignedJobs(list);
        setLoadingJobs(false);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'cleaningRequests');
        setLoadingJobs(false);
      }
    );

    return () => {
      unsubProfile();
      unsubJobs();
    };
  }, [userSignedIn, userUid]);

  const activeJobsCount = useMemo(
    () =>
      assignedJobs.filter((j) =>
        ['confirmed', 'on_the_way', 'arrived', 'in_progress'].includes(j.status)
      ).length,
    [assignedJobs]
  );

  const completedNetEarnings = useMemo(
    () =>
      assignedJobs
        .filter((j) => j.status === 'completed')
        .reduce((sum, j) => sum + (Number(j.providerNetPriceEgp) || 0), 0),
    [assignedJobs]
  );

  const openEditProfile = () => {
    if (!myTeam) return;
    setTeamName(myTeam.teamName);
    setLeadName(myTeam.leadName);
    setPhone(myTeam.phone);
    setTeamSize(String(myTeam.teamSize));
    setPackages(myTeam.packages);
    setProvidesSupplies(myTeam.providesSupplies);
    setCoverageArea(myTeam.coverageArea);
    setBioNote(myTeam.bioNote);
    setEditingProfile(true);
    setFeedback(null);
  };

  const togglePackage = (pkg: CleaningPackageType) => {
    setPackages((prev) =>
      prev.includes(pkg)
        ? prev.length === 1
          ? prev
          : prev.filter((x) => x !== pkg)
        : [...prev, pkg]
    );
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!userSignedIn || !userUid) {
      onRequireAuth();
      return;
    }

    const cleanTeam = teamName.trim().slice(0, 120);
    const cleanLead = leadName.trim().slice(0, 120);
    const cleanPhone = phone.trim().slice(0, 25);
    const cleanArea = coverageArea.trim().slice(0, 160);
    const cleanBio = bioNote.trim().slice(0, 300);
    const sizeNum = Math.max(1, Math.min(15, Math.round(Number(teamSize) || 1)));

    if (cleanTeam.length < 2 || cleanLead.length < 2) {
      setFeedback({ type: 'error', text: 'يرجى كتابة اسم الفريق واسم المسؤول بشكل صحيح.' });
      return;
    }
    if (cleanPhone.length < 8) {
      setFeedback({ type: 'error', text: 'يرجى إدخال رقم هاتف صحيح للتواصل.' });
      return;
    }

    setSaving(true);
    try {
      if (myTeam) {
        await updateDoc(doc(db, 'cleaningProviders', myTeam.id), {
          teamName: cleanTeam,
          leadName: cleanLead,
          phone: cleanPhone,
          teamSize: sizeNum,
          packages,
          providesSupplies,
          coverageArea: cleanArea,
          bioNote: cleanBio,
          updatedAt: serverTimestamp(),
        });
        setEditingProfile(false);
        setFeedback({ type: 'success', text: 'تم تحديث بيانات فريق التنظيف بنجاح.' });
      } else {
        const providerId = `clean_${userUid}`;
        await setDoc(doc(db, 'cleaningProviders', providerId), {
          uid: userUid,
          teamName: cleanTeam,
          leadName: cleanLead,
          phone: cleanPhone,
          teamSize: sizeNum,
          packages,
          providesSupplies,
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
          recipientScope: 'sanad_cleaning',
          senderUid: userUid,
          category: 'cleaning',
          title: 'طلب انضمام فريق تنظيف جديد',
          body: `تقدّم فريق «${cleanTeam}» بقيادة ${cleanLead} (${sizeNum} أفراد) للاعتماد في سند تنظيف منازل.`,
          targetPage: 'sanad_cleaning',
          targetTab: 'supervisor',
          refId: providerId,
        });
        setFeedback({
          type: 'success',
          text: 'تم إرسال طلب انضمام فريقك بنجاح! سيقوم مشرف سند تنظيف بمراجعته وتفعيله قريباً.',
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'cleaningProviders');
      setFeedback({ type: 'error', text: 'تعذر حفظ بيانات الفريق حالياً. يرجى المحاولة مرة أخرى.' });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAvailable = async () => {
    if (!myTeam) return;
    setBusyId(myTeam.id);
    try {
      await updateDoc(doc(db, 'cleaningProviders', myTeam.id), {
        available: !myTeam.available,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `cleaningProviders/${myTeam.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdateJobStatus = async (job: CleaningRequest, nextStatus: CleaningStatus) => {
    if (!userUid) return;
    setBusyId(job.id);
    try {
      await updateDoc(doc(db, 'cleaningRequests', job.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      const teamLabel = myTeam?.teamName || job.assignedTeamName || 'فريق التنظيف';
      const unitLabel = job.linkedApartmentTitle ? ` (${job.linkedApartmentTitle})` : '';
      void sendSanadNotification({
        recipientUid: job.customerId,
        senderUid: userUid,
        category: 'cleaning',
        title: `تحديث طلب التنظيف #${job.requestNumber}`,
        body: `${teamLabel}: ${CLEANING_STATUS_META[nextStatus].labelAr}${unitLabel}.`,
        targetPage: job.linkedApartmentId ? 'sanad_apartments' : 'sanad_cleaning',
        targetTab: job.linkedApartmentId ? 'remote_hub' : 'my_bookings',
        refId: job.id,
      });
      void sendSanadNotification({
        recipientScope: 'sanad_cleaning',
        senderUid: userUid,
        category: 'cleaning',
        title: `تحديث فريق التنظيف — #${job.requestNumber}`,
        body: `قام فريق «${teamLabel}» بتحديث الطلب #${job.requestNumber} إلى: ${CLEANING_STATUS_META[nextStatus].labelAr}.`,
        targetPage: 'sanad_cleaning',
        targetTab: 'supervisor',
        refId: job.id,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `cleaningRequests/${job.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleUploadHandoverPhotos = async (
    job: CleaningRequest,
    files: FileList | null
  ) => {
    if (!files || files.length === 0 || !userUid) return;
    const existing = Array.isArray(job.completionPhotoUrls) ? job.completionPhotoUrls : [];
    const remainingSlots = Math.max(0, 4 - existing.length);
    if (remainingSlots === 0) {
      setFeedback({ type: 'error', text: 'الحد الأقصى هو 4 صور استلام لكل طلب تنظيف.' });
      return;
    }

    setUploadingPhotoForId(job.id);
    setFeedback(null);
    try {
      const picked = Array.from(files).slice(0, remainingSlots);
      const uploadedUrls: string[] = [];
      for (const file of picked) {
        const { dataUrl } = await compressImageFileToDataUrl(file, 88000);
        uploadedUrls.push(dataUrl);
      }

      const nextPhotos = [...existing, ...uploadedUrls].slice(0, 4);
      await updateDoc(doc(db, 'cleaningRequests', job.id), {
        completionPhotoUrls: nextPhotos,
        updatedAt: serverTimestamp(),
      });

      const teamLabel = myTeam?.teamName || job.assignedTeamName || 'فريق التنظيف';
      const unitInfo = job.linkedApartmentTitle ? `لشقة «${job.linkedApartmentTitle}»` : '';
      void sendSanadNotification({
        recipientUid: job.customerId,
        senderUid: userUid,
        category: 'cleaning',
        title: `تم رفع صور استلام الشقة #${job.requestNumber}`,
        body: `رفع فريق «${teamLabel}» ${uploadedUrls.length} صورة توثيق جاهزية ${unitInfo} — يمكنك معاينتها الآن في ملف إدارة الشقة عن بُعد.`,
        targetPage: job.linkedApartmentId ? 'sanad_apartments' : 'sanad_cleaning',
        targetTab: job.linkedApartmentId ? 'remote_hub' : 'my_bookings',
        refId: job.id,
      });

      setFeedback({
        type: 'success',
        text: 'تم رفع صور الاستلام بنجاح وظهرت فوراً للمالك في «ملف إدارة الشقة عن بُعد».',
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `cleaningRequests/${job.id}`);
      setFeedback({ type: 'error', text: 'تعذر رفع صور الاستلام حالياً. يرجى المحاولة مرة أخرى.' });
    } finally {
      setUploadingPhotoForId(null);
    }
  };

  const handleRemoveHandoverPhoto = async (job: CleaningRequest, idx: number) => {
    const existing = Array.isArray(job.completionPhotoUrls) ? job.completionPhotoUrls : [];
    const nextPhotos = existing.filter((_, i) => i !== idx);
    setBusyId(job.id);
    try {
      await updateDoc(doc(db, 'cleaningRequests', job.id), {
        completionPhotoUrls: nextPhotos,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `cleaningRequests/${job.id}`);
    } finally {
      setBusyId(null);
    }
  };

  if (!userSignedIn) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3">
        <Sparkles className="w-10 h-10 text-[#C86D24] mx-auto" />
        <h3 className="text-base font-extrabold text-[#13202C]">بوابة فِرق التنظيف — سند</h3>
        <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
          سجّل دخولك لتسجيل فريق التنظيف الخاص بك في مرسى مطروح، واستلام طلبات تجهيز الشقق ورفع صور الاستلام مباشرة للملاك.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="px-5 py-2.5 rounded-xl bg-[#13202C] hover:bg-[#1E3142] text-white text-xs font-extrabold cursor-pointer"
        >
          تسجيل الدخول / إنشاء حساب
        </button>
      </div>
    );
  }

  if (loadingProfile) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
        جاري تحميل بوابة فِرق التنظيف...
      </div>
    );
  }

  const showRegistrationForm = !myTeam || editingProfile;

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

      {myTeam && !editingProfile && (
        <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-extrabold text-[#13202C]">{myTeam.teamName}</h2>
                <span
                  className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-extrabold ${SERVICE_PROVIDER_STATUS_META[myTeam.status].bgClass} ${SERVICE_PROVIDER_STATUS_META[myTeam.status].textClass}`}
                >
                  {SERVICE_PROVIDER_STATUS_META[myTeam.status].labelAr}
                </span>
              </div>
              <p className="text-xs text-slate-600">
                المسؤول: {myTeam.leadName} · {myTeam.teamSize} أفراد · {myTeam.coverageArea}
                {myTeam.providesSupplies ? ' · يوفّر مواد التنظيف' : ''}
              </p>
              {myTeam.status === 'rejected' && myTeam.rejectionReason && (
                <p className="text-xs text-rose-700 font-semibold">
                  سبب الرفض: {myTeam.rejectionReason}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {myTeam.status === 'approved' && (
                <button
                  type="button"
                  disabled={busyId === myTeam.id}
                  onClick={handleToggleAvailable}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border cursor-pointer ${
                    myTeam.available
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-slate-100 text-slate-600 border-slate-300'
                  }`}
                >
                  {myTeam.available ? (
                    <>
                      <PlayCircle className="w-3.5 h-3.5" />
                      <span>متاح لاستلام طلبات</span>
                    </>
                  ) : (
                    <>
                      <PauseCircle className="w-3.5 h-3.5" />
                      <span>مشغول حالياً</span>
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
                <span>تعديل بيانات الفريق</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-2 border-t border-slate-100">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] text-slate-500 font-semibold">مهام نشطة</div>
              <div className="text-lg font-extrabold text-[#13202C] font-mono-nums mt-0.5">
                {activeJobsCount}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] text-slate-500 font-semibold">إجمالي المهام</div>
              <div className="text-lg font-extrabold text-[#13202C] font-mono-nums mt-0.5">
                {assignedJobs.length}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
              <div className="text-[11px] text-emerald-800 font-semibold">صافي مستحقات الفريق</div>
              <div className="text-lg font-extrabold text-emerald-900 font-mono-nums mt-0.5">
                {formatEGP(completedNetEarnings)}
              </div>
            </div>
          </div>
        </section>
      )}

      {showRegistrationForm && (
        <form
          onSubmit={handleSaveProfile}
          className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-extrabold text-[#13202C]">
                {myTeam ? 'تعديل بيانات فريق التنظيف' : 'تسجيل فريق أو شركة تنظيف في «سند تنظيف منازل»'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                بعد اعتماد المشرف، تستقبل طلبات تجهيز الشقق مباشرة وترفع صور الاستلام من هاتفك لتصل للمالك فوراً.
              </p>
            </div>
            {myTeam && (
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
              <label className="block text-xs font-bold text-[#13202C] mb-1">اسم الفريق / الشركة *</label>
              <input
                type="text"
                required
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder="مثال: فريق مطروح كلين لتجهيز الشقق"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#13202C] mb-1">اسم قائد / مسؤول الفريق *</label>
              <input
                type="text"
                required
                value={leadName}
                onChange={(e) => setLeadName(e.target.value)}
                placeholder="الاسم الثلاثي"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs"
              />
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
              <label className="block text-xs font-bold text-[#13202C] mb-1">عدد أفراد الفريق</label>
              <input
                type="number"
                min={1}
                max={15}
                value={teamSize}
                onChange={(e) => setTeamSize(e.target.value)}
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
                placeholder="مثال: الشاطئ، عجيبة، علم الروم، وسط البلد"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs"
              />
            </div>

            <div className="flex items-center pt-5">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#13202C] cursor-pointer">
                <input
                  type="checkbox"
                  checked={providesSupplies}
                  onChange={(e) => setProvidesSupplies(e.target.checked)}
                  className="w-4 h-4 accent-[#C86D24]"
                />
                <span>الفريق يوفّر أدوات ومواد التنظيف والتعقيم</span>
              </label>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#13202C] mb-1.5">الباقات التي ينفذها الفريق *</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {CLEANING_PACKAGES_META.map((pkg) => {
                const active = packages.includes(pkg.id);
                return (
                  <button
                    key={pkg.id}
                    type="button"
                    onClick={() => togglePackage(pkg.id)}
                    className={`p-2.5 rounded-xl border text-right text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? 'bg-amber-50 border-[#C86D24] text-[#9A4E12]'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    {active ? '✓ ' : ''}
                    {pkg.titleAr}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#13202C] mb-1">نبذة عن خبرة الفريق (اختياري)</label>
            <textarea
              rows={2}
              maxLength={300}
              value={bioNote}
              onChange={(e) => setBioNote(e.target.value)}
              placeholder="مثال: خبرة في تجهيز شقق المصيف بين النزلاء والتنظيف العميق بالبخار"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
          >
            {saving
              ? 'جاري الحفظ...'
              : myTeam
                ? 'حفظ تعديلات الفريق'
                : 'إرسال طلب اعتماد الفريق'}
          </button>
        </form>
      )}

      {/* Assigned Cleaning Jobs */}
      {myTeam && myTeam.status === 'approved' && (
        <section className="space-y-3">
          <h3 className="text-sm font-extrabold text-[#13202C] flex items-center gap-1.5">
            <Users className="w-4 h-4 text-[#C86D24]" />
            <span>طلبات التنظيف المسندة لفريقك ({assignedJobs.length})</span>
          </h3>

          {loadingJobs ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-xs text-slate-500">
              جاري تحميل المهام المسندة...
            </div>
          ) : assignedJobs.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-7 text-center text-xs text-slate-500">
              لا توجد مهام مسندة لفريقك حالياً. عند إسناد مهمة جديدة من المشرف ستظهر هنا فوراً مع تنبيه في الجرس.
            </div>
          ) : (
            <div className="space-y-4">
              {assignedJobs.map((job) => {
                const stMeta = CLEANING_STATUS_META[job.status];
                const photos = Array.isArray(job.completionPhotoUrls) ? job.completionPhotoUrls : [];
                const isBusy = busyId === job.id;
                const isUploading = uploadingPhotoForId === job.id;
                const canMutate = ['confirmed', 'on_the_way', 'arrived', 'in_progress'].includes(
                  job.status
                );

                return (
                  <article
                    key={job.id}
                    className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono font-extrabold text-[#13202C]">
                            #{job.requestNumber}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${stMeta.bgClass} ${stMeta.textClass}`}
                          >
                            {stMeta.labelAr}
                          </span>
                          {job.linkedApartmentTitle && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-50 border border-sky-200 text-sky-900 text-[11px] font-bold">
                              <Building2 className="w-3 h-3" />
                              {job.linkedApartmentTitle}
                            </span>
                          )}
                        </div>
                        <div className="text-sm font-extrabold text-[#13202C]">
                          {PACKAGE_TITLE_MAP[job.packageType]} · {job.roomsCount} غرف ({job.areaSqm} م²)
                          {job.includeSupplies ? ' · شامل مواد التنظيف' : ' · بأدوات المنزل'}
                        </div>
                        <div className="text-xs text-slate-600 flex flex-wrap items-center gap-3">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-[#C86D24]" />
                            {job.cityArea} — {job.addressDetails}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                            {job.scheduledDate} · {job.scheduledTime}
                          </span>
                        </div>
                      </div>

                      <div className="text-left">
                        <div className="text-[11px] text-slate-500">صافي مستحق الفريق</div>
                        <div className="text-base font-extrabold text-emerald-700 font-mono-nums">
                          {formatEGP(job.providerNetPriceEgp)}
                        </div>
                      </div>
                    </div>

                    <div>
                      <ProviderCollectionBadge
                        paymentMethod={job.paymentMethod}
                        amountEgp={job.customerTotalEgp}
                        serviceType="cleaning"
                        requestId={job.id}
                      />
                    </div>

                    {job.customerNotes && (
                      <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-amber-950">
                        <span className="font-bold">ملاحظات العميل: </span>
                        {job.customerNotes}
                      </div>
                    )}

                    {/* Direct Handover Photos Upload (syncs instantly to Remote Hub) */}
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-extrabold text-[#13202C] flex items-center gap-1.5">
                            <Camera className="w-4 h-4 text-[#C86D24]" />
                            <span>صور استلام وتوثيق جاهزية الشقة ({photos.length}/4)</span>
                          </div>
                          <p className="text-[11px] text-slate-500">
                            تظهر تلقائياً للمالك في «ملف إدارة الشقة عن بُعد» فور رفعها.
                          </p>
                        </div>
                        {canMutate && photos.length < 4 && (
                          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#13202C] hover:bg-[#1E3142] text-white text-xs font-bold cursor-pointer">
                            <Camera className="w-3.5 h-3.5" />
                            <span>{isUploading ? 'جاري الرفع...' : 'رفع صور الاستلام'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              multiple
                              disabled={isUploading}
                              onChange={(e) => {
                                void handleUploadHandoverPhotos(job, e.target.files);
                                e.target.value = '';
                              }}
                              className="hidden"
                            />
                          </label>
                        )}
                      </div>

                      {photos.length > 0 && (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {photos.map((url, idx) => (
                            <div
                              key={`${job.id}_p_${idx}`}
                              className="relative aspect-[4/3] rounded-lg overflow-hidden border border-slate-200 bg-white"
                            >
                              <img
                                src={url}
                                alt={`صورة استلام ${idx + 1}`}
                                className="w-full h-full object-cover"
                              />
                              {canMutate && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveHandoverPhoto(job, idx)}
                                  aria-label="حذف الصورة"
                                  className="absolute top-1 left-1 p-1 rounded-md bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Action Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                      <div className="flex flex-wrap items-center gap-2">
                        <a
                          href={`tel:${job.customerPhone}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#13202C] text-xs font-bold"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>اتصال</span>
                        </a>
                        <a
                          href={toWhatsappHref(
                            job.customerPhone,
                            `مرحباً، فريق ${myTeam.teamName} من سند تنظيف منازل بخصوص الطلب #${job.requestNumber}`
                          )}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>واتساب</span>
                        </a>
                      </div>

                      {canMutate && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {job.status === 'confirmed' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleUpdateJobStatus(job, 'on_the_way')}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                            >
                              <Navigation className="w-3.5 h-3.5" />
                              <span>في الطريق</span>
                            </button>
                          )}
                          {(job.status === 'confirmed' || job.status === 'on_the_way') && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleUpdateJobStatus(job, 'arrived')}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                              <span>وصلنا للوحدة</span>
                            </button>
                          )}
                          {job.status !== 'in_progress' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleUpdateJobStatus(job, 'in_progress')}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                            >
                              <Sparkles className="w-3.5 h-3.5" />
                              <span>بدأنا التنظيف</span>
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleUpdateJobStatus(job, 'completed')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>تم التنفيذ والتسليم</span>
                          </button>
                        </div>
                      )}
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

interface SupervisorCleaningTeamsApprovalPanelProps {
  teams: CleaningTeamProvider[];
  supervisorUid: string | null;
  supervisorName: string;
}

export function SupervisorCleaningTeamsApprovalPanel({
  teams,
  supervisorUid,
  supervisorName,
}: SupervisorCleaningTeamsApprovalPanelProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectDrafts, setRejectDrafts] = useState<Record<string, string>>({});

  const handleSetStatus = async (
    team: CleaningTeamProvider,
    status: 'approved' | 'rejected' | 'suspended'
  ) => {
    setBusyId(team.id);
    try {
      const reason = status === 'rejected' ? (rejectDrafts[team.id] || '').trim().slice(0, 250) : '';
      await updateDoc(doc(db, 'cleaningProviders', team.id), {
        status,
        rejectionReason: reason,
        reviewedByName: (supervisorName || 'مشرف التنظيف').slice(0, 120),
        updatedAt: serverTimestamp(),
      });
      if (supervisorUid) {
        void sendSanadNotification({
          recipientUid: team.uid,
          senderUid: supervisorUid,
          category: 'cleaning',
          title:
            status === 'approved'
              ? 'تم اعتماد فريقك في «سند تنظيف منازل»'
              : status === 'rejected'
                ? 'تحديث بخصوص طلب اعتماد فريق التنظيف'
                : 'تم إيقاف حساب فريق التنظيف مؤقتاً',
          body:
            status === 'approved'
              ? `تم تفعيل فريق «${team.teamName}» بنجاح! يمكنك الآن استقبال طلبات التنظيف ورفع صور الاستلام مباشرة.`
              : status === 'rejected'
                ? `لم يتم اعتماد الطلب حالياً${reason ? `: ${reason}` : '.'}`
                : 'تم إيقاف الحساب مؤقتاً من قِبل مشرف الخدمة.',
          targetPage: 'sanad_cleaning',
          targetTab: 'provider_portal',
          refId: team.id,
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `cleaningProviders/${team.id}`);
    } finally {
      setBusyId(null);
    }
  };

  if (teams.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
        لا توجد فرق تنظيف مسجلة للاعتماد حتى الآن.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {teams.map((team) => {
        const meta = SERVICE_PROVIDER_STATUS_META[team.status];
        const isBusy = busyId === team.id;
        return (
          <div
            key={team.id}
            className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-extrabold text-[#13202C]">{team.teamName}</span>
                  <span
                    className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${meta.bgClass} ${meta.textClass}`}
                  >
                    {meta.labelAr}
                  </span>
                  <span className="text-[11px] font-bold text-slate-500">
                    {team.teamSize} أفراد · {team.providesSupplies ? 'يوفر مواد التنظيف' : 'أدوات العميل'}
                  </span>
                </div>
                <div className="text-xs text-slate-600">
                  المسؤول: {team.leadName} · {team.coverageArea} · هاتف: <span dir="ltr">{team.phone}</span>
                </div>
                {team.bioNote && <p className="text-xs text-slate-500">{team.bioNote}</p>}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {team.status !== 'approved' && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleSetStatus(team, 'approved')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>اعتماد وتفعيل</span>
                  </button>
                )}
                {team.status === 'approved' && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleSetStatus(team, 'suspended')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    <PauseCircle className="w-3.5 h-3.5" />
                    <span>إيقاف مؤقت</span>
                  </button>
                )}
                {team.status !== 'rejected' && (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={rejectDrafts[team.id] || ''}
                      onChange={(e) =>
                        setRejectDrafts((prev) => ({ ...prev, [team.id]: e.target.value }))
                      }
                      placeholder="سبب الرفض (اختياري)"
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs w-36"
                    />
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleSetStatus(team, 'rejected')}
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
