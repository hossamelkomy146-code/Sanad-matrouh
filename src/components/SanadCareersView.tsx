import React, { useEffect, useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import {
  AlertCircle,
  Briefcase,
  CheckCircle2,
  CreditCard,
  FileText,
  IdCard,
  Loader2,
  MapPin,
  MessageSquareText,
  Phone,
  Send,
  ShieldCheck,
  Shirt,
  Trash2,
  Upload,
  UserCheck,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  ADMIN_JOB_ROLES,
  AdminJobRoleId,
  JOB_APPLICATION_STATUS_META,
  JobApplication,
  JobApplicationTrack,
  SERVICE_JOB_ROLES,
  ServiceJobRoleId,
  UserProfile,
} from '../types';
import { assertFirestoreMediaBudget, compressImageFileToDataUrl } from '../utils/imageUpload';
import { sendSanadNotification } from '../utils/sanadNotifications';
import { triggerHaptic } from '../utils/appExperience';

interface SanadCareersViewProps {
  initialTrack?: JobApplicationTrack;
  userUid: string | null;
  userProfile: UserProfile | null;
  onRequestLogin: (actionLabel: string) => void;
  onOpenLaundryProviderPortal?: () => void;
}

type CareersTab = 'service_field' | 'administrative' | 'my_applications';

const MAX_CV_RAW_BYTES = 450 * 1024; // ~450 KB -> base64 ~600 KB, well inside 650 KB rule cap

function countNameParts(fullName: string): number {
  return fullName
    .trim()
    .split(/\s+/)
    .filter((w) => w.length >= 2).length;
}

function generateApplicationNumber(track: JobApplicationTrack): string {
  const prefix = track === 'administrative' ? 'ADM' : 'JOB';
  const rand = Math.floor(100000 + Math.random() * 900000);
  return `${prefix}-${rand}`;
}

function formatArabicDate(val: unknown): string {
  try {
    let ms = 0;
    if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: unknown }).toMillis === 'function') {
      ms = (val as { toMillis: () => number }).toMillis();
    }
    if (!ms) return 'الآن';
    return new Intl.DateTimeFormat('ar-EG', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ms));
  } catch {
    return 'الآن';
  }
}

export function SanadCareersView({
  initialTrack = 'service_field',
  userUid,
  userProfile,
  onRequestLogin,
  onOpenLaundryProviderPortal,
}: SanadCareersViewProps) {
  const [activeTab, setActiveTab] = useState<CareersTab>(initialTrack);

  // Sync tab when sidebar button switches track
  useEffect(() => {
    setActiveTab(initialTrack);
  }, [initialTrack]);

  // --- Track A: Field Services Job State ---
  const [serviceRoleId, setServiceRoleId] = useState<ServiceJobRoleId>('delivery_driver');
  const [customSpecialty, setCustomSpecialty] = useState('');
  const [quadFullName, setQuadFullName] = useState(userProfile?.fullName ?? '');
  const [servicePhone, setServicePhone] = useState(userProfile?.phone ?? '');
  const [serviceAddress, setServiceAddress] = useState(userProfile?.detailedAddress ?? '');
  const [serviceNotes, setServiceNotes] = useState('');
  const [idFrontPhotoUrl, setIdFrontPhotoUrl] = useState('');
  const [idBackPhotoUrl, setIdBackPhotoUrl] = useState('');
  const [uploadingIdSide, setUploadingIdSide] = useState<'front' | 'back' | null>(null);

  // --- Track B: Administrative Job State ---
  const [adminRoleId, setAdminRoleId] = useState<AdminJobRoleId>('customer_service');
  const [adminFullName, setAdminFullName] = useState(userProfile?.fullName ?? '');
  const [adminPhone, setAdminPhone] = useState(userProfile?.phone ?? '');
  const [adminNotes, setAdminNotes] = useState('');
  const [cvDataUrl, setCvDataUrl] = useState('');
  const [cvFileName, setCvFileName] = useState('');
  const [cvMimeType, setCvMimeType] = useState('');
  const [cvSizeKb, setCvSizeKb] = useState<number>(0);
  const [uploadingCv, setUploadingCv] = useState(false);

  // --- Shared Submission & My Applications State ---
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [myApps, setMyApps] = useState<JobApplication[]>([]);
  const [loadingApps, setLoadingApps] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Prefill from user profile when it loads
  useEffect(() => {
    if (!userProfile) return;
    setQuadFullName((prev) => prev || userProfile.fullName || '');
    setServicePhone((prev) => prev || userProfile.phone || '');
    setServiceAddress((prev) => prev || userProfile.detailedAddress || '');
    setAdminFullName((prev) => prev || userProfile.fullName || '');
    setAdminPhone((prev) => prev || userProfile.phone || '');
  }, [userProfile]);

  // Listen to applicant's own job applications in real time
  useEffect(() => {
    if (!userUid) {
      setMyApps([]);
      return;
    }
    setLoadingApps(true);
    const q = query(collection(db, 'jobApplications'), where('applicantUid', '==', userUid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: JobApplication[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<JobApplication, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setMyApps(list);
        setLoadingApps(false);
      },
      (err) => {
        setLoadingApps(false);
        handleFirestoreError(err, OperationType.LIST, 'jobApplications');
      }
    );
    return () => unsub();
  }, [userUid]);

  const quadNamePartsCount = useMemo(() => countNameParts(quadFullName), [quadFullName]);

  async function handleIdPhotoUpload(side: 'front' | 'back', file: File | null) {
    if (!file) return;
    setErrorMsg(null);
    if (!file.type.startsWith('image/')) {
      setErrorMsg('يرجى رفع صورة واضحة للبطاقة الشخصية (JPG / PNG / WebP).');
      return;
    }
    try {
      setUploadingIdSide(side);
      const { dataUrl } = await compressImageFileToDataUrl(file, 95000);
      if (dataUrl.length > 155000) {
        setErrorMsg('حجم صورة البطاقة كبير، يرجى اختيار صورة أوضح بحجم أصغر.');
        return;
      }
      if (side === 'front') {
        setIdFrontPhotoUrl(dataUrl);
      } else {
        setIdBackPhotoUrl(dataUrl);
      }
      triggerHaptic('light');
    } catch {
      setErrorMsg('تعذر قراءة صورة البطاقة، يرجى المحاولة مرة أخرى.');
    } finally {
      setUploadingIdSide(null);
    }
  }

  async function handleCvUpload(file: File | null) {
    if (!file) return;
    setErrorMsg(null);
    const allowedMimes = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ];
    const isImage = file.type.startsWith('image/');
    const isDoc = allowedMimes.includes(file.type);
    const ext = file.name.toLowerCase().split('.').pop() || '';
    const isExtAllowed = ['pdf', 'doc', 'docx', 'jpg', 'jpeg', 'png', 'webp'].includes(ext);

    if (!isImage && !isDoc && !isExtAllowed) {
      setErrorMsg('يرجى رفع السيرة الذاتية بصيغة PDF أو Word (DOC/DOCX) أو صورة واضحة.');
      return;
    }

    try {
      setUploadingCv(true);
      if (isImage) {
        const { dataUrl, sizeKb } = await compressImageFileToDataUrl(file, 160000);
        setCvDataUrl(dataUrl);
        setCvFileName(file.name.slice(0, 150));
        setCvMimeType('image/jpeg');
        setCvSizeKb(Math.max(1, Math.round(sizeKb)));
      } else {
        if (file.size > MAX_CV_RAW_BYTES) {
          setErrorMsg(
            `حجم ملف السيرة الذاتية (${Math.round(file.size / 1024)} ك.ب) يتجاوز الحد الأقصى المسموح (450 ك.ب). يرجى ضغط ملف PDF أو رفعه كصورة واضحة.`
          );
          return;
        }
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
          reader.onerror = () => reject(new Error('read_failed'));
          reader.readAsDataURL(file);
        });
        if (!dataUrl || dataUrl.length > 640000) {
          setErrorMsg('حجم الملف بعد التشفير كبير، يرجى رفع ملف PDF مضغوط أقل من 450 ك.ب.');
          return;
        }
        const resolvedMime =
          file.type ||
          (ext === 'pdf'
            ? 'application/pdf'
            : ext === 'docx'
              ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
              : 'application/msword');
        setCvDataUrl(dataUrl);
        setCvFileName(file.name.slice(0, 150));
        setCvMimeType(resolvedMime);
        setCvSizeKb(Math.max(1, Math.round(file.size / 1024)));
      }
      triggerHaptic('light');
    } catch {
      setErrorMsg('تعذر قراءة ملف السيرة الذاتية، يرجى المحاولة مرة أخرى.');
    } finally {
      setUploadingCv(false);
    }
  }

  async function handleSubmitServiceApplication(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!userUid) {
      onRequestLogin('التقدم للانضمام إلى فريق سند');
      return;
    }

    const cleanName = quadFullName.trim();
    const cleanPhone = servicePhone.trim();
    const cleanAddress = serviceAddress.trim();
    const cleanSpecialty = customSpecialty.trim();

    if (countNameParts(cleanName) < 4) {
      setErrorMsg('يرجى إدخال الاسم رباعياً كما هو مدوّن في بطاقة الرقم القومي (4 أسماء على الأقل).');
      return;
    }
    if (cleanPhone.length < 8) {
      setErrorMsg('يرجى إدخال رقم تواصل صحيح (11 رقم).');
      return;
    }
    if (cleanAddress.length < 4) {
      setErrorMsg('يرجى إدخال العنوان السكني بالتفصيل.');
      return;
    }
    if (serviceRoleId === 'other_craftsman' && cleanSpecialty.length < 2) {
      setErrorMsg('يرجى تحديد نوع الحرفة أو التخصص (مثال: نجار، فني تكييف، ألوميتال...).');
      return;
    }
    if (!idFrontPhotoUrl || !idBackPhotoUrl) {
      setErrorMsg('يرجى رفع صورة البطاقة الشخصية (وش وظهر) لاستكمال الطلب.');
      return;
    }

    const roleMeta = SERVICE_JOB_ROLES.find((r) => r.id === serviceRoleId);
    const roleLabel =
      serviceRoleId === 'other_craftsman' && cleanSpecialty
        ? `صنايعي: ${cleanSpecialty}`
        : roleMeta?.labelAr ?? 'خدمة ميدانية';
    const appNum = generateApplicationNumber('service_field');

    try {
      assertFirestoreMediaBudget([idFrontPhotoUrl, idBackPhotoUrl], 320000);
      setSubmitting(true);
      const docRef = await addDoc(collection(db, 'jobApplications'), {
        applicationNumber: appNum,
        track: 'service_field',
        applicantUid: userUid,
        fullName: cleanName.slice(0, 140),
        phone: cleanPhone.slice(0, 25),
        address: cleanAddress.slice(0, 300),
        roleId: serviceRoleId,
        roleLabel: roleLabel.slice(0, 100),
        customSpecialty: cleanSpecialty.slice(0, 120),
        idFrontPhotoUrl,
        idBackPhotoUrl,
        cvDataUrl: '',
        cvFileName: '',
        cvMimeType: '',
        notes: serviceNotes.trim().slice(0, 500),
        status: 'pending',
        ownerReply: '',
        reviewedByName: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      void sendSanadNotification({
        recipientScope: 'all_supervisors',
        senderUid: userUid,
        category: 'system',
        title: `طلب انضمام جديد لفريق سند (${roleLabel})`,
        body: `تقدّم ${cleanName} بطلب وظيفة «${roleLabel}» برقم ${appNum} بانتظار مراجعة ورد المالك.`,
        targetPage: 'owner',
        targetTab: 'careers',
        refId: docRef.id,
      });

      triggerHaptic('medium');
      setSuccessMsg(`تم إرسال طلبك بنجاح برقم (${appNum})! سيتم مراجعته والرد عليك مباشرة من مالك المنصة.`);
      setIdFrontPhotoUrl('');
      setIdBackPhotoUrl('');
      setCustomSpecialty('');
      setServiceNotes('');
      setActiveTab('my_applications');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'jobApplications');
      setErrorMsg('حدث خطأ أثناء إرسال الطلب، يرجى التحقق من البيانات والمحاولة مرة أخرى.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmitAdminApplication(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!userUid) {
      onRequestLogin('التقدم للوظائف الإدارية في سند');
      return;
    }

    const cleanName = adminFullName.trim();
    const cleanPhone = adminPhone.trim();

    if (cleanName.length < 4) {
      setErrorMsg('يرجى إدخال الاسم الكامل بشكل صحيح.');
      return;
    }
    if (cleanPhone.length < 8) {
      setErrorMsg('يرجى إدخال رقم التليفون بشكل صحيح.');
      return;
    }
    if (!cvDataUrl || !cvFileName) {
      setErrorMsg('يرجى رفع السيرة الذاتية (CV) لاستكمال التقدم للوظيفة الإدارية.');
      return;
    }

    const roleMeta = ADMIN_JOB_ROLES.find((r) => r.id === adminRoleId);
    const roleLabel = roleMeta?.labelAr ?? 'وظيفة إدارية';
    const appNum = generateApplicationNumber('administrative');

    try {
      setSubmitting(true);
      const docRef = await addDoc(collection(db, 'jobApplications'), {
        applicationNumber: appNum,
        track: 'administrative',
        applicantUid: userUid,
        fullName: cleanName.slice(0, 140),
        phone: cleanPhone.slice(0, 25),
        address: '',
        roleId: adminRoleId,
        roleLabel: roleLabel.slice(0, 100),
        customSpecialty: '',
        idFrontPhotoUrl: '',
        idBackPhotoUrl: '',
        cvDataUrl,
        cvFileName: cvFileName.slice(0, 160),
        cvMimeType: cvMimeType.slice(0, 120),
        notes: adminNotes.trim().slice(0, 500),
        status: 'pending',
        ownerReply: '',
        reviewedByName: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      void sendSanadNotification({
        recipientScope: 'all_supervisors',
        senderUid: userUid,
        category: 'system',
        title: `طلب وظيفة إدارية جديد (${roleLabel})`,
        body: `تقدّم ${cleanName} لوظيفة «${roleLabel}» مع السيرة الذاتية برقم ${appNum} بانتظار مراجعة المالك.`,
        targetPage: 'owner',
        targetTab: 'careers',
        refId: docRef.id,
      });

      triggerHaptic('medium');
      setSuccessMsg(`تم إرسال طلبك للوظيفة الإدارية بنجاح برقم (${appNum})! سيقوم المالك بمراجعة سيرتك الذاتية والرد عليك هنا.`);
      setCvDataUrl('');
      setCvFileName('');
      setCvMimeType('');
      setCvSizeKb(0);
      setAdminNotes('');
      setActiveTab('my_applications');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'jobApplications');
      setErrorMsg('تعذر إرسال طلب الوظيفة الإدارية، يرجى التحقق من حجم السيرة الذاتية والمحاولة مجدداً.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleWithdrawPending(app: JobApplication) {
    if (app.status !== 'pending') return;
    try {
      setDeletingId(app.id);
      await deleteDoc(doc(db, 'jobApplications', app.id));
      triggerHaptic('light');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `jobApplications/${app.id}`);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div dir="rtl" className="max-w-5xl mx-auto space-y-5">
      {/* Editorial Hero Header */}
      <section className="rounded-3xl bg-gradient-to-l from-[#13202C] via-[#1B2D3E] to-[#13202C] text-white p-5 sm:p-7 shadow-lg border border-slate-800/70">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>بوابة التوظيف الرسمية — شركة سند مرسى مطروح</span>
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-extrabold leading-tight">
              {activeTab === 'administrative'
                ? 'التقدم للوظائف الإدارية في سند'
                : activeTab === 'my_applications'
                  ? 'متابعة طلبات التوظيف ورد المالك'
                  : 'انضم إلى فريق سند — وظائف الخدمات الميدانية'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              تُراجع جميع الطلبات والمستندات بسرية تامة مباشرة من مالك المنصة، ويصلك الرد الرسمي وقرار القبول داخل حسابك فور المراجعة.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <div className="px-3.5 py-2 rounded-2xl bg-white/10 border border-white/15 text-center">
              <div className="font-mono-nums text-lg font-extrabold text-amber-300">
                {SERVICE_JOB_ROLES.length + ADMIN_JOB_ROLES.length}
              </div>
              <div className="text-[11px] text-slate-200">مساراً وظيفياً</div>
            </div>
          </div>
        </div>

        {/* Track Switcher Tabs */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              setActiveTab('service_field');
            }}
            className={`flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
              activeTab === 'service_field'
                ? 'bg-[#C86D24] text-white shadow-md'
                : 'bg-white/10 hover:bg-white/15 text-slate-100 border border-white/10'
            }`}
          >
            <Wrench className="w-4 h-4 shrink-0" />
            <span>انضم إلى فريق سند (الخدمات)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              setActiveTab('administrative');
            }}
            className={`flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
              activeTab === 'administrative'
                ? 'bg-emerald-600 text-white shadow-md'
                : 'bg-white/10 hover:bg-white/15 text-slate-100 border border-white/10'
            }`}
          >
            <Briefcase className="w-4 h-4 shrink-0" />
            <span>التقدم للوظائف الإدارية</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              setActiveTab('my_applications');
            }}
            className={`flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
              activeTab === 'my_applications'
                ? 'bg-white text-[#13202C] shadow-md'
                : 'bg-white/10 hover:bg-white/15 text-slate-100 border border-white/10'
            }`}
          >
            <UserCheck className="w-4 h-4 shrink-0" />
            <span>طلباتي ورد المالك</span>
            {myApps.length > 0 && (
              <span className="font-mono-nums px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-[#C86D24] text-white">
                {myApps.length}
              </span>
            )}
          </button>
        </div>
      </section>

      {/* Alerts */}
      {errorMsg && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 flex items-start gap-2.5 text-rose-800 text-xs sm:text-sm font-bold">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-600" />
          <span className="flex-1">{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg(null)} className="text-rose-500 hover:text-rose-700 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {successMsg && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3.5 flex items-start gap-2.5 text-emerald-900 text-xs sm:text-sm font-bold">
          <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-emerald-600" />
          <span className="flex-1">{successMsg}</span>
          <button type="button" onClick={() => setSuccessMsg(null)} className="text-emerald-600 hover:text-emerald-800 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ================================================================
          TRACK A: انضم إلى فريق سند (وظائف خدمات سند الميدانية)
         ================================================================ */}
      {activeTab === 'service_field' && (
        <form
          onSubmit={handleSubmitServiceApplication}
          className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-7 shadow-xs space-y-6"
        >
          <div className="space-y-1">
            <h2 className="font-display text-base sm:text-lg font-extrabold text-[#13202C] flex items-center gap-2">
              <Users className="w-5 h-5 text-[#C86D24]" />
              <span>1. اختر الوظيفة أو الخدمة التي ترغب في العمل بها</span>
            </h2>
            <p className="text-xs text-slate-500">
              متاح للأطباء، التمريض، السائقين، الحرفيين والصنايعية، عمال التنظيف ونقل العفش، وأصحاب
              الأوناش والسيارات وعربيات المياه وأصحاب المغاسل (دراي كلين وسجاد).
            </p>
          </div>

          {serviceRoleId === 'laundry_owner' && onOpenLaundryProviderPortal && (
            <div className="rounded-2xl bg-indigo-50 border border-indigo-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-700 text-white flex items-center justify-center shrink-0">
                  <Shirt className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs sm:text-sm font-extrabold text-indigo-950">
                    لديك مغسلة دراي كلين أو سجاد جاهزة؟
                  </div>
                  <p className="text-[11px] sm:text-xs text-indigo-800 mt-0.5">
                    يمكنك إكمال طلب الانضمام هنا لمراجعة الإدارة، أو تسجيل بيانات مغسلتك مباشرة
                    داخل بوابة أصحاب المغاسل في خدمة سند دراي كلين وسجاد.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenLaundryProviderPortal}
                className="px-4 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-extrabold shrink-0 transition-colors cursor-pointer"
              >
                فتح بوابة تسجيل مغسلتك مباشرة
              </button>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
            {SERVICE_JOB_ROLES.map((role) => {
              const selected = serviceRoleId === role.id;
              return (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setServiceRoleId(role.id as ServiceJobRoleId);
                  }}
                  className={`text-right p-3 rounded-2xl border transition-all cursor-pointer ${
                    selected
                      ? 'bg-[#13202C] text-white border-[#13202C] shadow-sm ring-2 ring-[#C86D24]/40'
                      : 'bg-[#F8F9FA] hover:bg-amber-50/50 text-[#13202C] border-slate-200 hover:border-[#C86D24]'
                  }`}
                >
                  <div className="font-display text-xs sm:text-[13px] font-extrabold leading-snug">
                    {role.labelAr}
                  </div>
                  <div
                    className={`text-[10px] sm:text-[11px] mt-1 leading-snug ${
                      selected ? 'text-amber-200' : 'text-slate-500'
                    }`}
                  >
                    {role.subtitleAr}
                  </div>
                </button>
              );
            })}
          </div>

          {serviceRoleId === 'other_craftsman' && (
            <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 space-y-1.5">
              <label className="block text-xs font-extrabold text-[#13202C]">
                حدد نوع الصناعة أو الحرفة بالتفصيل *
              </label>
              <input
                type="text"
                value={customSpecialty}
                onChange={(e) => setCustomSpecialty(e.target.value)}
                placeholder="مثال: نجار، فني تكييف وتبريد، ألوميتال، سيراميك، حداد..."
                maxLength={120}
                className="w-full px-3.5 py-2.5 rounded-xl border border-amber-300 bg-white text-sm text-[#13202C] focus:outline-none focus:ring-2 focus:ring-[#C86D24]"
              />
            </div>
          )}

          {/* Personal & Contact Details */}
          <div className="space-y-4 pt-2 border-t border-slate-100">
            <h2 className="font-display text-base sm:text-lg font-extrabold text-[#13202C] flex items-center gap-2">
              <IdCard className="w-5 h-5 text-[#C86D24]" />
              <span>2. البيانات الشخصية كما هي مدوّنة بالبطاقة</span>
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5 md:col-span-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-extrabold text-[#13202C]">
                    الاسم رباعي كما هو مدوّن في البطاقة الشخصية *
                  </label>
                  <span
                    className={`text-[11px] font-bold ${
                      quadNamePartsCount >= 4 ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {quadNamePartsCount >= 4
                      ? 'الاسم رباعي مكتمل ✓'
                      : `أدخل 4 أسماء (${quadNamePartsCount}/4)`}
                  </span>
                </div>
                <input
                  type="text"
                  required
                  value={quadFullName}
                  onChange={(e) => setQuadFullName(e.target.value)}
                  placeholder="مثال: محمد أحمد محمود عبد الله"
                  maxLength={140}
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-white text-sm text-[#13202C] focus:outline-none focus:ring-2 focus:ring-[#C86D24]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-[#13202C] flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-[#C86D24]" />
                  <span>رقم التواصل (موبايل / واتساب) *</span>
                </label>
                <input
                  type="tel"
                  required
                  value={servicePhone}
                  onChange={(e) => setServicePhone(e.target.value)}
                  placeholder="010xxxxxxxx"
                  maxLength={25}
                  dir="ltr"
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-white text-sm text-right font-mono-nums text-[#13202C] focus:outline-none focus:ring-2 focus:ring-[#C86D24]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-[#13202C] flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#C86D24]" />
                  <span>العنوان بالتفصيل *</span>
                </label>
                <input
                  type="text"
                  required
                  value={serviceAddress}
                  onChange={(e) => setServiceAddress(e.target.value)}
                  placeholder="المنطقة / الشارع — مرسى مطروح"
                  maxLength={300}
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-white text-sm text-[#13202C] focus:outline-none focus:ring-2 focus:ring-[#C86D24]"
                />
              </div>
            </div>
          </div>

          {/* National ID Front & Back Upload */}
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="font-display text-base sm:text-lg font-extrabold text-[#13202C] flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-[#C86D24]" />
                <span>3. رفع صورة بطاقة الرقم القومي (وش وظهر) *</span>
              </h2>
              <span className="text-[11px] font-bold text-slate-500">
                محمية بسرية تامة — يطّلع عليها مالك المنصة فقط
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Front ID */}
              <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-[#F8F9FA] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-[#13202C]">صورة البطاقة (الأمام / الوش) *</span>
                  {idFrontPhotoUrl && (
                    <button
                      type="button"
                      onClick={() => setIdFrontPhotoUrl('')}
                      className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
                    >
                      تغيير الصورة
                    </button>
                  )}
                </div>
                {idFrontPhotoUrl ? (
                  <img
                    src={idFrontPhotoUrl}
                    alt="وجه البطاقة الشخصية"
                    className="w-full h-40 object-cover rounded-xl border border-slate-200 bg-white"
                  />
                ) : (
                  <label className="flex flex-col items-center justify-center gap-2 h-36 rounded-xl bg-white border border-slate-200 hover:border-[#C86D24] cursor-pointer transition-colors text-center px-3">
                    {uploadingIdSide === 'front' ? (
                      <Loader2 className="w-6 h-6 animate-spin text-[#C86D24]" />
                    ) : (
                      <Upload className="w-6 h-6 text-[#C86D24]" />
                    )}
                    <span className="text-xs font-bold text-[#13202C]">
                      {uploadingIdSide === 'front' ? 'جاري تجهيز وضغط الصورة...' : 'اضغط لرفع صورة وش البطاقة'}
                    </span>
                    <span className="text-[11px] text-slate-400">صورة واضحة ومقروءة للبيانات</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleIdPhotoUpload('front', e.target.files?.[0] ?? null)}
                    />
                  </label>
                )}
              </div>

              {/* Back ID */}
              <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-[#F8F9FA] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-[#13202C]">صورة البطاقة (الخلف / الظهر) *</span>
                  {idBackPhotoUrl && (
                    <button
                      type="button"
                      onClick={() => setIdBackPhotoUrl('')}
                      className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
                    >
                      تغيير الصورة
                    </button>
                  )}
                </div>
                {idBackPhotoUrl ? (
                  <img
                    src={idBackPhotoUrl}
                    alt="ظهر البطاقة الشخصية"
                    className="w-full h-40 object-cover rounded-xl border border-slate-200 bg-white"
                  />
                ) : (
                  <label className="flex flex-col items-center justify-center gap-2 h-36 rounded-xl bg-white border border-slate-200 hover:border-[#C86D24] cursor-pointer transition-colors text-center px-3">
                    {uploadingIdSide === 'back' ? (
                      <Loader2 className="w-6 h-6 animate-spin text-[#C86D24]" />
                    ) : (
                      <Upload className="w-6 h-6 text-[#C86D24]" />
                    )}
                    <span className="text-xs font-bold text-[#13202C]">
                      {uploadingIdSide === 'back' ? 'جاري تجهيز وضغط الصورة...' : 'اضغط لرفع صورة ظهر البطاقة'}
                    </span>
                    <span className="text-[11px] text-slate-400">توضيح المهنة والعنوان بالخلف</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleIdPhotoUpload('back', e.target.files?.[0] ?? null)}
                    />
                  </label>
                )}
              </div>
            </div>
          </div>

          {/* Optional Experience Notes */}
          <div className="space-y-1.5">
            <label className="text-xs font-extrabold text-[#13202C]">
              نبذة عن خبرتك أو مواصفات سيارتك / ونشك (اختياري)
            </label>
            <textarea
              rows={2}
              value={serviceNotes}
              onChange={(e) => setServiceNotes(e.target.value)}
              maxLength={500}
              placeholder="مثال: خبرة 7 سنوات في السباكة / أمتلك سيارة موديل 2022 / عربية مياه 10 طن..."
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-[#13202C] focus:outline-none focus:ring-2 focus:ring-[#C86D24]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || uploadingIdSide !== null}
            className="w-full sm:w-auto min-w-[240px] inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl bg-[#C86D24] hover:bg-[#AE5D1D] disabled:opacity-60 text-white font-display text-sm sm:text-base font-extrabold shadow-md transition-all cursor-pointer"
          >
            {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
            <span>{submitting ? 'جاري إرسال الطلب...' : 'التقدم بالطلب'}</span>
          </button>
        </form>
      )}

      {/* ================================================================
          TRACK B: التقدم للوظائف الإدارية
         ================================================================ */}
      {activeTab === 'administrative' && (
        <form
          onSubmit={handleSubmitAdminApplication}
          className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-7 shadow-xs space-y-6"
        >
          <div className="space-y-1">
            <h2 className="font-display text-base sm:text-lg font-extrabold text-[#13202C] flex items-center gap-2">
              <Briefcase className="w-5 h-5 text-emerald-700" />
              <span>1. اختر الوظيفة الإدارية المطلوبة</span>
            </h2>
            <p className="text-xs text-slate-500">
              انضم إلى الفريق الإداري والتنفيذي لشركة سند للتوريدات والتجارة الإلكترونية.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {ADMIN_JOB_ROLES.map((role) => {
              const selected = adminRoleId === role.id;
              return (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setAdminRoleId(role.id as AdminJobRoleId);
                  }}
                  className={`text-right p-4 rounded-2xl border transition-all cursor-pointer ${
                    selected
                      ? 'bg-emerald-900 text-white border-emerald-900 shadow-sm ring-2 ring-emerald-400/50'
                      : 'bg-[#F8F9FA] hover:bg-emerald-50/50 text-[#13202C] border-slate-200 hover:border-emerald-600'
                  }`}
                >
                  <div className="font-display text-sm font-extrabold">{role.labelAr}</div>
                  <div
                    className={`text-[11px] mt-1 leading-relaxed ${
                      selected ? 'text-emerald-100' : 'text-slate-500'
                    }`}
                  >
                    {role.subtitleAr}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Applicant Basic Info */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <div className="space-y-1.5">
              <label className="text-xs font-extrabold text-[#13202C]">
                الاسم الكامل *
              </label>
              <input
                type="text"
                required
                value={adminFullName}
                onChange={(e) => setAdminFullName(e.target.value)}
                placeholder="اكتب اسمك الكامل"
                maxLength={140}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-white text-sm text-[#13202C] focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-extrabold text-[#13202C]">
                رقم التليفون *
              </label>
              <input
                type="tel"
                required
                value={adminPhone}
                onChange={(e) => setAdminPhone(e.target.value)}
                placeholder="010xxxxxxxx"
                maxLength={25}
                dir="ltr"
                className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-white text-sm text-right font-mono-nums text-[#13202C] focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          {/* CV Upload */}
          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <label className="font-display text-sm sm:text-base font-extrabold text-[#13202C] flex items-center gap-2">
                <FileText className="w-5 h-5 text-emerald-700" />
                <span>2. رفع السيرة الذاتية للمتقدم (CV) *</span>
              </label>
              <span className="text-[11px] font-semibold text-slate-500">
                PDF أو Word (حتى 450 ك.ب) أو صورة واضحة للسيرة الذاتية
              </span>
            </div>

            {cvDataUrl ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-emerald-700 text-white flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-[#13202C] truncate">{cvFileName}</div>
                    <div className="text-xs text-emerald-800 font-semibold">
                      تم إرفاق السيرة الذاتية بنجاح {cvSizeKb > 0 ? `(${cvSizeKb} ك.ب)` : ''} ✓
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCvDataUrl('');
                    setCvFileName('');
                    setCvMimeType('');
                    setCvSizeKb(0);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-white border border-rose-200 text-rose-700 text-xs font-bold hover:bg-rose-50 shrink-0 cursor-pointer"
                >
                  حذف وتغيير
                </button>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center gap-2 py-7 px-4 rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/30 hover:bg-emerald-50/60 cursor-pointer transition-colors text-center">
                {uploadingCv ? (
                  <Loader2 className="w-7 h-7 animate-spin text-emerald-700" />
                ) : (
                  <Upload className="w-7 h-7 text-emerald-700" />
                )}
                <div className="text-sm font-extrabold text-[#13202C]">
                  {uploadingCv ? 'جاري تجهيز ملف السيرة الذاتية...' : 'اضغط لرفع ملف السيرة الذاتية (CV)'}
                </div>
                <div className="text-xs text-slate-500">
                  يدعم ملفات PDF / DOC / DOCX أو صورة واضحة للسيرة الذاتية
                </div>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/*"
                  className="hidden"
                  onChange={(e) => handleCvUpload(e.target.files?.[0] ?? null)}
                />
              </label>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-extrabold text-[#13202C]">
              رسالة تعريفية أو ملخص الخبرات السابقة (اختياري)
            </label>
            <textarea
              rows={2}
              value={adminNotes}
              onChange={(e) => setAdminNotes(e.target.value)}
              maxLength={500}
              placeholder="اكتب نبذة مختصرة عن خبراتك أو أوقات التواصل المناسبة..."
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-[#13202C] focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || uploadingCv}
            className="w-full sm:w-auto min-w-[240px] inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-display text-sm sm:text-base font-extrabold shadow-md transition-all cursor-pointer"
          >
            {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
            <span>{submitting ? 'جاري إرسال الطلب...' : 'التقدم بالطلب'}</span>
          </button>
        </form>
      )}

      {/* ================================================================
          TAB 3: طلباتي ورد المالك
         ================================================================ */}
      {activeTab === 'my_applications' && (
        <section className="space-y-4">
          {!userUid ? (
            <div className="bg-white border border-slate-200 rounded-3xl p-8 text-center space-y-3">
              <p className="text-sm font-bold text-[#13202C]">
                سجّل الدخول لمتابعة طلبات التوظيف الخاصة بك والاطلاع على رد مالك المنصة.
              </p>
              <button
                type="button"
                onClick={() => onRequestLogin('متابعة طلبات التوظيف')}
                className="px-6 py-2.5 rounded-xl bg-[#13202C] hover:bg-[#C86D24] text-white text-xs font-extrabold transition-colors cursor-pointer"
              >
                تسجيل الدخول
              </button>
            </div>
          ) : loadingApps ? (
            <div className="bg-white border border-slate-200 rounded-3xl p-8 flex items-center justify-center gap-2 text-slate-500 text-sm font-bold">
              <Loader2 className="w-5 h-5 animate-spin text-[#C86D24]" />
              <span>جاري تحميل طلبات التوظيف...</span>
            </div>
          ) : myApps.length === 0 ? (
            <div className="bg-white border border-dashed border-slate-300 rounded-3xl p-8 text-center space-y-3">
              <div className="text-sm font-extrabold text-[#13202C]">
                لم تتقدم بأي طلب توظيف حتى الآن
              </div>
              <p className="text-xs text-slate-500">
                اختر بين «انضم إلى فريق سند (الخدمات)» أو «الوظائف الإدارية» وأرسل طلبك ليتم مراجعته من المالك.
              </p>
              <div className="flex items-center justify-center gap-2.5 flex-wrap pt-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('service_field')}
                  className="px-4 py-2.5 rounded-xl bg-[#C86D24] text-white text-xs font-extrabold cursor-pointer"
                >
                  التقدم لوظائف الخدمات
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('administrative')}
                  className="px-4 py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-extrabold cursor-pointer"
                >
                  التقدم للوظائف الإدارية
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {myApps.map((app) => {
                const statusMeta = JOB_APPLICATION_STATUS_META[app.status];
                return (
                  <div
                    key={app.id}
                    className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3 shadow-xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono-nums text-xs font-extrabold text-slate-500">
                            {app.applicationNumber}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold ${
                              app.track === 'administrative'
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : 'bg-amber-50 text-amber-900 border border-amber-200'
                            }`}
                          >
                            {app.track === 'administrative' ? 'وظيفة إدارية' : 'فريق خدمات سند'}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-md text-[11px] font-extrabold border ${statusMeta.bgClass} ${statusMeta.textClass}`}
                          >
                            {statusMeta.labelAr}
                          </span>
                        </div>
                        <h3 className="font-display text-sm sm:text-base font-extrabold text-[#13202C]">
                          {app.roleLabel} — {app.fullName}
                        </h3>
                        <div className="text-xs text-slate-500">
                          تاريخ التقديم: {formatArabicDate(app.createdAt)} · التواصل: {app.phone}
                        </div>
                      </div>

                      {app.status === 'pending' && (
                        <button
                          type="button"
                          disabled={deletingId === app.id}
                          onClick={() => handleWithdrawPending(app)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>سحب الطلب</span>
                        </button>
                      )}
                    </div>

                    {app.ownerReply ? (
                      <div className="rounded-xl bg-[#13202C] text-white p-3.5 space-y-1">
                        <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-300">
                          <MessageSquareText className="w-4 h-4 shrink-0" />
                          <span>رد مالك منصة سند ({app.reviewedByName || 'الإدارة العليا'}):</span>
                        </div>
                        <p className="text-xs sm:text-sm text-slate-100 leading-relaxed whitespace-pre-line">
                          {app.ownerReply}
                        </p>
                      </div>
                    ) : (
                      <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 text-xs text-slate-600">
                        طلبك وصل بنجاح وجاري مراجعته من مالك المنصة — سيظهر الرد هنا ويصلك تنبيه فوري فور المراجعة.
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
