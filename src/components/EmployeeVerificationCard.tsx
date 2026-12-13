import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BadgeCheck,
  Building2,
  Camera,
  CheckCircle2,
  Clock,
  CreditCard,
  FileBadge,
  Hash,
  Phone,
  ScanFace,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import {
  EMPLOYEE_VERIFICATION_META,
  EmployeeVerification,
  UserProfile,
} from '../types';
import { compressImageFileToDataUrl } from '../utils/imageUpload';
import { FEATURE_FLAGS } from '../utils/featureFlags';
import {
  isValidEgyptianNationalId,
  isValidPhoneNumber,
  normalizeNationalId,
  normalizePhoneNumber,
  submitEmployeeVerificationAtomic,
} from '../utils/identityUniqueness';
import { LiveCameraCaptureModal, LiveCaptureMode } from './LiveCameraCaptureModal';

interface EmployeeVerificationCardProps {
  userUid: string;
  userProfile: UserProfile | null;
  verification: EmployeeVerification | null;
  isSupervisor: boolean;
  isSiteOwner: boolean;
}

const PHOTO_MAX_CHARS = 66000;

export function EmployeeVerificationCard({
  userUid,
  userProfile,
  verification,
  isSupervisor,
  isSiteOwner,
}: EmployeeVerificationCardProps) {
  const [fullName, setFullName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [phone, setPhone] = useState('');
  const [nationalId, setNationalId] = useState('');
  const [employeeCode, setEmployeeCode] = useState('');

  // 3 Required Live Camera Photos
  const [liveSelfieImageUrl, setLiveSelfieImageUrl] = useState('');
  const [idCardImageUrl, setIdCardImageUrl] = useState('');
  const [idCardBackImageUrl, setIdCardBackImageUrl] = useState('');

  // 2 Optional Supporting Work Documents ("إن وجد")
  const [companyBadgeImageUrl, setCompanyBadgeImageUrl] = useState('');
  const [employmentProofImageUrl, setEmploymentProofImageUrl] = useState('');

  // Live Camera Modal state
  const [cameraModalMode, setCameraModalMode] = useState<LiveCaptureMode | null>(null);

  const [uploadingBadge, setUploadingBadge] = useState(false);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (verification) {
      setFullName((prev) => prev || verification.fullName || userProfile?.fullName || '');
      setCompanyName((prev) => prev || verification.companyName || userProfile?.companyName || '');
      setPhone((prev) => prev || verification.phone || userProfile?.phone || '');
      setNationalId((prev) => prev || verification.nationalId || '');
      setEmployeeCode((prev) => prev || verification.employeeCode || '');
      setLiveSelfieImageUrl((prev) => prev || verification.liveSelfieImageUrl || '');
      setIdCardImageUrl((prev) => prev || verification.idCardImageUrl || '');
      setIdCardBackImageUrl((prev) => prev || verification.idCardBackImageUrl || '');
      setCompanyBadgeImageUrl((prev) => prev || verification.companyBadgeImageUrl || '');
      setEmploymentProofImageUrl((prev) => prev || verification.employmentProofImageUrl || '');
    } else if (userProfile) {
      setFullName((prev) => prev || userProfile.fullName || '');
      setCompanyName((prev) => prev || userProfile.companyName || '');
      setPhone((prev) => prev || userProfile.phone || '');
    }
  }, [verification, userProfile]);

  async function handleSelectOptionalPhoto(
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'badge' | 'proof'
  ) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (target === 'badge') setUploadingBadge(true);
    else setUploadingProof(true);
    setErrorMsg(null);
    try {
      const { dataUrl } = await compressImageFileToDataUrl(file, PHOTO_MAX_CHARS);
      if (target === 'badge') setCompanyBadgeImageUrl(dataUrl);
      else setEmploymentProofImageUrl(dataUrl);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر تجهيز الصورة المختارة.');
    } finally {
      if (target === 'badge') setUploadingBadge(false);
      else setUploadingProof(false);
    }
  }

  function handleLiveCaptured(dataUrl: string) {
    setErrorMsg(null);
    if (cameraModalMode === 'face') {
      setLiveSelfieImageUrl(dataUrl);
    } else if (cameraModalMode === 'id_front') {
      setIdCardImageUrl(dataUrl);
    } else if (cameraModalMode === 'id_back') {
      setIdCardBackImageUrl(dataUrl);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submittingRef.current) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setErrorMsg('لا يوجد اتصال بالإنترنت حالياً. يرجى التأكد من الاتصال قبل إرسال صور التوثيق.');
      return;
    }

    const cleanName = fullName.trim();
    const cleanCompany = companyName.trim();
    const cleanCode = employeeCode.trim();
    const cleanNid = normalizeNationalId(nationalId);
    const cleanPhone = normalizePhoneNumber(phone);

    if (cleanName.length < 4) {
      setErrorMsg('يرجى إدخال الاسم الرباعي بالكامل كما هو موضح بالبطاقة الشخصية.');
      return;
    }
    if (cleanCompany.length < 2) {
      setErrorMsg('يرجى إدخال اسم الشركة أو جهة العمل التابع لها.');
      return;
    }
    if (!isValidPhoneNumber(cleanPhone)) {
      setErrorMsg('يرجى إدخال رقم تليفون صحيح.');
      return;
    }
    if (!isValidEgyptianNationalId(cleanNid)) {
      setErrorMsg('الرقم القومي يجب أن يتكون من 14 رقماً صحيحاً (يبدأ بـ 2 أو 3).');
      return;
    }
    if (!liveSelfieImageUrl) {
      setErrorMsg('يرجى فتح الكاميرا والتقاط صورة حيّة للوجه للتأكد من الملامح ومطابقتها بالبطاقة.');
      return;
    }
    if (!idCardImageUrl) {
      setErrorMsg('يرجى تصوير وجه البطاقة الشخصية بالكاميرا.');
      return;
    }
    if (!idCardBackImageUrl) {
      setErrorMsg('يرجى تصوير ظهر البطاقة الشخصية بالكاميرا.');
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      await submitEmployeeVerificationAtomic({
        uid: userUid,
        fullName: cleanName,
        companyName: cleanCompany,
        employeeCode: cleanCode,
        nationalId: cleanNid,
        phone: cleanPhone,
        liveSelfieImageUrl,
        idCardImageUrl,
        idCardBackImageUrl,
        companyBadgeImageUrl,
        employmentProofImageUrl,
        existingVerification: verification,
      });
      setSuccessMsg(
        'تم إرسال صور التوثيق بنجاح! سيتم مطابقة الصورة الحيّة مع البطاقة وش وظهر من قِبل المشرفين وإشعارك فور نزول الرصيد وتفعيل الحساب.'
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'تعذر إرسال طلب التوثيق حالياً. يرجى المحاولة مرة أخرى.'
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  const statusMeta = verification
    ? (EMPLOYEE_VERIFICATION_META[verification.status] ?? EMPLOYEE_VERIFICATION_META.pending)
    : null;
  const maskedNationalId =
    verification && verification.nationalId.length === 14
      ? `${'•'.repeat(10)}${verification.nationalId.slice(-4)}`
      : verification?.nationalId ?? '';

  if (isSupervisor || isSiteOwner) {
    return (
      <div
        id="employee-verification-section"
        className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-5 flex items-center gap-3.5"
      >
        <div className="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
          <BadgeCheck className="w-6 h-6" />
        </div>
        <div>
          <div className="font-display text-sm font-bold text-emerald-950">
            حساب إداري موثّق تلقائياً ✓
          </div>
          <p className="text-xs text-emerald-800 mt-0.5 leading-relaxed">
            بصفتك {isSiteOwner ? 'مالك الموقع' : 'مشرف معتمد'} في شركة سند، جميع خدمات السداد
            والتقسيط{FEATURE_FLAGS.sanadGameya ? ' وسند جمعية' : ''} مفعّلة لحسابك تلقائياً،
            ويمكنك مراجعة وتوثيق حسابات الموظفين من لوحة المشرفين.
          </p>
        </div>
      </div>
    );
  }

  return (
    <section
      id="employee-verification-section"
      className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs"
    >
      {/* Header */}
      <div className="px-5 sm:px-6 py-4 bg-gradient-to-l from-amber-50/80 via-white to-sky-50/50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-100 border border-amber-200 text-[#C86D24] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-[#13202C]">
              توثيق الهوية ونزول الرصيد (مرة واحدة بالكاميرا)
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              تصوير البطاقة وش وظهر + صورة حيّة للوجه بالكاميرا لتفعيل السداد عند المرتب والتقسيط على 3 شهور
            </p>
          </div>
        </div>

        {statusMeta ? (
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border text-xs font-bold ${statusMeta.bgClass} ${statusMeta.textClass}`}
          >
            {verification?.status === 'verified' ? (
              <BadgeCheck className="w-3.5 h-3.5" />
            ) : verification?.status === 'pending' ? (
              <Clock className="w-3.5 h-3.5" />
            ) : (
              <AlertCircle className="w-3.5 h-3.5" />
            )}
            <span>{statusMeta.label}</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-amber-200 bg-amber-50 text-amber-800 text-xs font-bold">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>بانتظار التوثيق لنزول الرصيد</span>
          </span>
        )}
      </div>

      <div className="p-5 sm:p-6 space-y-5">
        {/* VERIFIED STATE */}
        {verification?.status === 'verified' && (
          <div className="bg-emerald-50/80 border border-emerald-200 rounded-xl p-4 sm:p-5 space-y-3">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-display text-sm font-bold text-emerald-950">
                  تمت الموافقة وتوثيق هويتك ونزول الرصيد بنجاح ✓
                </div>
                <p className="text-xs text-emerald-800 leading-relaxed">
                  يمكنك الآن الاستفادة الفورية من الدفع عند المرتب والتقسيط على 3 شهور بحدك
                  الائتماني المتجدد بأمان تام.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-emerald-200/70 text-xs">
              <div className="bg-white/90 rounded-lg px-3 py-2 border border-emerald-100">
                <span className="text-slate-500 block text-[11px]">الاسم الموثّق</span>
                <strong className="text-[#13202C]">{verification.fullName}</strong>
              </div>
              <div className="bg-white/90 rounded-lg px-3 py-2 border border-emerald-100">
                <span className="text-slate-500 block text-[11px]">الشركة</span>
                <strong className="text-[#13202C]">
                  {verification.companyName}
                  {verification.employeeCode ? (
                    <>
                      {' · '}
                      <span className="font-mono-nums">{verification.employeeCode}</span>
                    </>
                  ) : null}
                </strong>
              </div>
              <div className="bg-white/90 rounded-lg px-3 py-2 border border-emerald-100">
                <span className="text-slate-500 block text-[11px]">الرقم القومي المسجل</span>
                <strong className="font-mono-nums text-[#13202C]" dir="ltr">
                  {maskedNationalId}
                </strong>
              </div>
            </div>
          </div>
        )}

        {/* PENDING STATE */}
        {verification?.status === 'pending' && (
          <div className="bg-amber-50/80 border border-amber-200 rounded-xl p-4 sm:p-5 space-y-4">
            <div className="flex items-start gap-3">
              <Clock className="w-6 h-6 text-[#C86D24] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-display text-sm font-bold text-amber-950">
                  طلبك قيد المراجعة الآن لنزول الرصيد لدى مشرفي شركة سند
                </div>
                <p className="text-xs text-amber-900 leading-relaxed">
                  تم استلام الصورة الحيّة للوجه وصور البطاقة (وش وظهر) بنجاح والتحقق من عدم تكرار
                  البيانات. سيصلك إشعار فوري فور الموافقة، ويمكنك الطلب حالياً بطريقة «الدفع عند
                  الاستلام» لحين التفعيل.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-2 border-t border-amber-200/70">
              {verification.liveSelfieImageUrl && (
                <div className="bg-white rounded-xl p-2 border border-amber-200/70 space-y-1">
                  <div className="text-[11px] font-bold text-slate-600">الصورة الحيّة للوجه</div>
                  <img
                    src={verification.liveSelfieImageUrl}
                    alt="الصورة الحيّة للوجه"
                    className="w-full h-24 object-cover rounded-lg border border-slate-200"
                  />
                </div>
              )}
              <div className="bg-white rounded-xl p-2 border border-amber-200/70 space-y-1">
                <div className="text-[11px] font-bold text-slate-600">البطاقة (الوجه)</div>
                <img
                  src={verification.idCardImageUrl}
                  alt="وجه البطاقة الشخصية"
                  className="w-full h-24 object-cover rounded-lg border border-slate-200"
                />
              </div>
              {verification.idCardBackImageUrl && (
                <div className="bg-white rounded-xl p-2 border border-amber-200/70 space-y-1">
                  <div className="text-[11px] font-bold text-slate-600">البطاقة (الظهر)</div>
                  <img
                    src={verification.idCardBackImageUrl}
                    alt="ظهر البطاقة الشخصية"
                    className="w-full h-24 object-cover rounded-lg border border-slate-200"
                  />
                </div>
              )}
              {verification.companyBadgeImageUrl && (
                <div className="bg-white rounded-xl p-2 border border-amber-200/70 space-y-1">
                  <div className="text-[11px] font-bold text-slate-600">كارنيه العمل</div>
                  <img
                    src={verification.companyBadgeImageUrl}
                    alt="كارنيه العمل"
                    className="w-full h-24 object-cover rounded-lg border border-slate-200"
                  />
                </div>
              )}
              {verification.employmentProofImageUrl && (
                <div className="bg-white rounded-xl p-2 border border-amber-200/70 space-y-1">
                  <div className="text-[11px] font-bold text-slate-600">إثبات الوظيفة</div>
                  <img
                    src={verification.employmentProofImageUrl}
                    alt="إثبات الوظيفة"
                    className="w-full h-24 object-cover rounded-lg border border-slate-200"
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* SUSPENDED / ESCALATED TO OWNER STATE */}
        {verification?.status === 'suspended' && (
          <div className="bg-orange-50/80 border border-orange-300 rounded-xl p-4 space-y-2">
            <div className="flex items-center gap-2 text-sm font-bold text-orange-950">
              <ShieldAlert className="w-5 h-5 text-orange-600 shrink-0" />
              <span>تم تعليق العملية مؤقتاً وإحالتها إلى صاحب الموقع للبتّ في أمرها</span>
            </div>
            {verification.rejectionReason && (
              <p className="text-xs text-rose-900 bg-white border border-orange-200 rounded-lg p-2.5">
                <strong>ملاحظة المشرف:</strong> {verification.rejectionReason}
              </p>
            )}
            <p className="text-xs text-orange-900/90 leading-relaxed">
              طلبك الآن أمام صاحب الموقع لاتخاذ القرار النهائي؛ سيصلك إشعار فوري بمجرد البتّ فيه.
              يمكنك التواصل مع خدمة العملاء لأي استفسار.
            </p>
          </div>
        )}

        {/* NEW SUBMISSION OR RESUBMIT AFTER REJECTION */}
        {(!verification || verification.status === 'rejected') && (
          <form onSubmit={handleSubmit} className="space-y-5">
            {verification?.status === 'rejected' && (
              <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-bold text-rose-900">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>تم رفض الطلب السابق — يمكنك إعادة التصوير وتحديث البيانات وإعادة الإرسال</span>
                </div>
                {verification.rejectionReason && (
                  <p className="text-xs text-rose-800 leading-relaxed">
                    <strong>سبب الرفض:</strong> {verification.rejectionReason}
                  </p>
                )}
              </div>
            )}

            {/* Live Verification Rules Banner */}
            <div className="bg-sky-50/70 border border-sky-200/80 rounded-xl p-3.5 text-xs text-sky-950 space-y-1.5 leading-relaxed">
              <div className="font-bold flex items-center gap-1.5 text-sky-900">
                <ScanFace className="w-4 h-4 text-sky-600 shrink-0" />
                <span>خطوات التوثيق السريعة بالكاميرا:</span>
              </div>
              <p className="text-[11px] text-sky-900/90">
                1) التقاط <strong>صورة حيّة للوجه بالكاميرا</strong> لمطابقة الملامح مع صاحب البطاقة
                · 2) تصوير <strong>البطاقة الشخصية وش وظهر</strong> بوضوح · 3) إضافة{' '}
                <strong>كارنيه العمل وإثبات الوظيفة (اختياري إن وجد)</strong>. يمنع النظام تلقائياً
                تكرار رقم التليفون أو الرقم القومي أو صورة البطاقة في أكثر من حساب.
              </p>
            </div>

            {/* Basic Identity Inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1">
                  <User className="w-3.5 h-3.5 text-slate-400" />
                  <span>الاسم الرباعي (كما بالبطاقة)</span>
                </label>
                <input
                  type="text"
                  required
                  minLength={4}
                  maxLength={120}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="أدخل الاسم الرباعي مطابقاً للبطاقة"
                  className="w-full text-sm px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
                />
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1">
                  <Building2 className="w-3.5 h-3.5 text-slate-400" />
                  <span>اسم الشركة / جهة العمل</span>
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={140}
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="اسم الشركة المسجل بها"
                  className="w-full text-sm px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1">
                  <CreditCard className="w-3.5 h-3.5 text-slate-400" />
                  <span>الرقم القومي (14 رقم)</span>
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  maxLength={14}
                  dir="ltr"
                  value={nationalId}
                  onChange={(e) => setNationalId(normalizeNationalId(e.target.value).slice(0, 14))}
                  placeholder="29501010101234"
                  className="w-full text-sm text-right font-mono-nums px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
                />
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  <span>رقم التليفون (غير مكرر)</span>
                </label>
                <input
                  type="tel"
                  required
                  minLength={8}
                  maxLength={25}
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="01000000000"
                  className="w-full text-sm text-right font-mono-nums px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
                />
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1">
                  <Hash className="w-3.5 h-3.5 text-slate-400" />
                  <span>الكود الوظيفي (اختياري إن وجد)</span>
                </label>
                <input
                  type="text"
                  maxLength={40}
                  dir="ltr"
                  value={employeeCode}
                  onChange={(e) => setEmployeeCode(e.target.value)}
                  placeholder="مثال: EMP-1042"
                  className="w-full text-sm text-right font-mono-nums px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
                />
              </div>
            </div>

            {/* SECTION A: 3 REQUIRED LIVE CAMERA CAPTURES */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-extrabold text-[#13202C] flex items-center gap-1.5">
                  <Camera className="w-4 h-4 text-[#C86D24]" />
                  <span>الصور المطلوبة بالتصوير المباشر بالكاميرا (إلزامي)</span>
                </h3>
                <span className="text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md">
                  3 صور بالكاميرا
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {/* 1. Live Face Selfie */}
                <div className="border-2 border-sky-200 rounded-xl p-3.5 bg-sky-50/35 space-y-2.5 flex flex-col">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-bold text-[#13202C]">
                      1. صورة حيّة للوجه *
                    </span>
                    {liveSelfieImageUrl && (
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-md">
                        حيّة ✓
                      </span>
                    )}
                  </div>

                  {liveSelfieImageUrl ? (
                    <img
                      src={liveSelfieImageUrl}
                      alt="معاينة الصورة الحيّة للوجه"
                      className="w-full h-36 object-cover rounded-lg border border-sky-200 bg-white"
                    />
                  ) : (
                    <div className="w-full h-36 rounded-lg border-2 border-dashed border-sky-300 bg-white flex flex-col items-center justify-center text-center p-3 gap-1.5">
                      <ScanFace className="w-8 h-8 text-sky-500" />
                      <span className="text-[11px] font-semibold text-slate-600 leading-snug">
                        تُلتقط مباشرة بالكاميرا الأمامية للتأكد من الملامح ومطابقة البطاقة
                      </span>
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setCameraModalMode('face')}
                    className="mt-auto w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-[#13202C] hover:bg-[#C86D24] text-white text-xs font-bold rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>
                      {liveSelfieImageUrl ? 'إعادة التقاط صورة الوجه' : 'فتح الكاميرا (صورة الوجه)'}
                    </span>
                  </button>
                </div>

                {/* 2. National ID Card FRONT */}
                <div className="border border-slate-200 rounded-xl p-3.5 bg-[#F8F9FA] space-y-2.5 flex flex-col">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-bold text-[#13202C]">
                      2. البطاقة (الوجه الأمامي) *
                    </span>
                    {idCardImageUrl && (
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-md">
                        جاهزة ✓
                      </span>
                    )}
                  </div>

                  {idCardImageUrl ? (
                    <img
                      src={idCardImageUrl}
                      alt="معاينة وجه البطاقة الشخصية"
                      className="w-full h-36 object-cover rounded-lg border border-slate-200 bg-white"
                    />
                  ) : (
                    <div className="w-full h-36 rounded-lg border-2 border-dashed border-slate-300 bg-white flex flex-col items-center justify-center text-center p-3 gap-1.5">
                      <CreditCard className="w-7 h-7 text-slate-400" />
                      <span className="text-[11px] font-medium text-slate-500 leading-snug">
                        صوّر وجه البطاقة بوضوح لإظهار الصورة والاسم والرقم القومي
                      </span>
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setCameraModalMode('id_front')}
                    className="mt-auto w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-white hover:bg-amber-50 border border-slate-300 hover:border-[#C86D24] text-xs font-bold text-[#13202C] rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Camera className="w-3.5 h-3.5 text-[#C86D24]" />
                    <span>{idCardImageUrl ? 'إعادة تصوير الوجه' : 'تصوير وجه البطاقة'}</span>
                  </button>
                </div>

                {/* 3. National ID Card BACK */}
                <div className="border border-slate-200 rounded-xl p-3.5 bg-[#F8F9FA] space-y-2.5 flex flex-col">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-bold text-[#13202C]">
                      3. البطاقة (الظهر) *
                    </span>
                    {idCardBackImageUrl && (
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-md">
                        جاهزة ✓
                      </span>
                    )}
                  </div>

                  {idCardBackImageUrl ? (
                    <img
                      src={idCardBackImageUrl}
                      alt="معاينة ظهر البطاقة الشخصية"
                      className="w-full h-36 object-cover rounded-lg border border-slate-200 bg-white"
                    />
                  ) : (
                    <div className="w-full h-36 rounded-lg border-2 border-dashed border-slate-300 bg-white flex flex-col items-center justify-center text-center p-3 gap-1.5">
                      <CreditCard className="w-7 h-7 text-slate-400" />
                      <span className="text-[11px] font-medium text-slate-500 leading-snug">
                        صوّر ظهر البطاقة بوضوح لإظهار الوظيفة والعنوان والصلاحية
                      </span>
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setCameraModalMode('id_back')}
                    className="mt-auto w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-white hover:bg-amber-50 border border-slate-300 hover:border-[#C86D24] text-xs font-bold text-[#13202C] rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Camera className="w-3.5 h-3.5 text-[#C86D24]" />
                    <span>{idCardBackImageUrl ? 'إعادة تصوير الظهر' : 'تصوير ظهر البطاقة'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* SECTION B: 2 OPTIONAL SUPPORTING DOCUMENTS ("إن وجد") */}
            <div className="space-y-2.5 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <FileBadge className="w-4 h-4 text-slate-500" />
                  <span>مستندات العمل الإضافية (اختياري — إن وجد)</span>
                </h3>
                <span className="text-[10px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                  تُسرّع الموافقة إن توفرت
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {/* Optional 1: Company Badge */}
                <div className="border border-slate-200 rounded-xl p-3 bg-white space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-800">
                      صورة كارنيه العمل (إن وجد)
                    </span>
                    {companyBadgeImageUrl ? (
                      <button
                        type="button"
                        onClick={() => setCompanyBadgeImageUrl('')}
                        className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-600 hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>إزالة</span>
                      </button>
                    ) : (
                      <span className="text-[10px] text-slate-400 font-semibold">اختياري</span>
                    )}
                  </div>

                  {companyBadgeImageUrl && (
                    <img
                      src={companyBadgeImageUrl}
                      alt="معاينة كارنيه العمل"
                      className="w-full h-28 object-cover rounded-lg border border-slate-200"
                    />
                  )}

                  <label className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-[#F8F9FA] hover:bg-amber-50 border border-slate-200 hover:border-[#C86D24] text-xs font-semibold text-[#13202C] rounded-lg transition-colors cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-[#C86D24]" />
                    <span>
                      {uploadingBadge
                        ? 'جاري تجهيز الصورة...'
                        : companyBadgeImageUrl
                          ? 'تغيير صورة كارنيه العمل'
                          : 'إرفاق / تصوير كارنيه العمل (إن وجد)'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleSelectOptionalPhoto(e, 'badge')}
                      disabled={uploadingBadge || submitting}
                      className="hidden"
                    />
                  </label>
                </div>

                {/* Optional 2: Employment Proof / Salary Slip */}
                <div className="border border-slate-200 rounded-xl p-3 bg-white space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-800">
                      إثبات الوظيفة / مفردات المرتب (إن وجد)
                    </span>
                    {employmentProofImageUrl ? (
                      <button
                        type="button"
                        onClick={() => setEmploymentProofImageUrl('')}
                        className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-600 hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>إزالة</span>
                      </button>
                    ) : (
                      <span className="text-[10px] text-slate-400 font-semibold">اختياري</span>
                    )}
                  </div>

                  {employmentProofImageUrl && (
                    <img
                      src={employmentProofImageUrl}
                      alt="معاينة إثبات الوظيفة"
                      className="w-full h-28 object-cover rounded-lg border border-slate-200"
                    />
                  )}

                  <label className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-[#F8F9FA] hover:bg-amber-50 border border-slate-200 hover:border-[#C86D24] text-xs font-semibold text-[#13202C] rounded-lg transition-colors cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-[#C86D24]" />
                    <span>
                      {uploadingProof
                        ? 'جاري تجهيز الصورة...'
                        : employmentProofImageUrl
                          ? 'تغيير صورة إثبات الوظيفة'
                          : 'إرفاق / تصوير إثبات الوظيفة (إن وجد)'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleSelectOptionalPhoto(e, 'proof')}
                      disabled={uploadingProof || submitting}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            </div>

            {errorMsg && (
              <div className="flex items-start gap-2 text-xs font-semibold text-rose-800 bg-rose-50 border border-rose-200 rounded-xl p-3">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="flex items-start gap-2 text-xs font-semibold text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{successMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || uploadingBadge || uploadingProof}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-6 bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-sm font-bold rounded-xl disabled:opacity-50 transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>
                {submitting
                  ? 'جاري التحقق من عدم التكرار وإرسال الطلب...'
                  : verification?.status === 'rejected'
                    ? 'إعادة إرسال صور التوثيق للمراجعة'
                    : 'إرسال طلب التوثيق لنزول الرصيد'}
              </span>
            </button>
          </form>
        )}
      </div>

      {/* Live Camera Capture Modal */}
      <LiveCameraCaptureModal
        open={cameraModalMode !== null}
        mode={cameraModalMode ?? 'face'}
        onClose={() => setCameraModalMode(null)}
        onCaptured={handleLiveCaptured}
      />
    </section>
  );
}
