import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { sendEmailVerification, signOut } from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  CreditCard,
  Eye,
  Fingerprint,
  LogOut,
  Mail,
  MapPin,
  PackageCheck,
  Phone,
  RefreshCw,
  ShieldCheck,
  User,
} from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { SANAD_LOGO_URL } from '../data/catalogData';
import { isHonoraryOwnerEmail, UserProfile } from '../types';
import {
  enrollFingerprintCredential,
  getLastAuthHint,
  getStoredBiometricCredential,
  isBiometricSupported,
  saveLastAuthHint,
  setBiometricSessionUnlocked,
  verifyFingerprintCredential,
} from '../utils/biometricAuth';
import {
  hasReceivedWelcomeNotification,
  saveWelcomeNotificationRecord,
  showWelcomeAccountNotification,
} from '../utils/mobileNotifications';
import {
  claimUniquePhoneForUser,
  normalizePhoneNumber,
} from '../utils/identityUniqueness';
import { AuthFormPanel } from './AuthFormPanel';
import { LanguageToggleButton } from './LanguageToggleButton';
import { useLanguage } from '../i18n/LanguageContext';

interface LoginGateViewProps {
  authReady: boolean;
  profileLoaded: boolean;
  userUid: string | null;
  userEmail: string | null;
  userPhone: string | null;
  userEmailVerified: boolean;
  userDisplayName: string | null;
  userProfile: UserProfile | null;
  isSupervisor: boolean;
  isSiteOwner: boolean;
  biometricLocked: boolean;
  onBiometricUnlocked: () => void;
  onEnterSite: () => void;
  onBrowseAsGuest?: () => void;
  onOpenPrivacy?: () => void;
}

export function LoginGateView({
  authReady,
  profileLoaded,
  userUid,
  userEmail,
  userPhone,
  userEmailVerified,
  userDisplayName,
  userProfile,
  isSupervisor,
  isSiteOwner,
  biometricLocked,
  onBiometricUnlocked,
  onEnterSite,
  onBrowseAsGuest,
  onOpenPrivacy,
}: LoginGateViewProps) {
  const { dir } = useLanguage();
  const [fullName, setFullName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [detailedAddress, setDetailedAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [biometricLoading, setBiometricLoading] = useState(false);
  const [biometricSupported, setBiometricSupported] = useState(false);
  const [hasBiometricForUser, setHasBiometricForUser] = useState(false);
  const [verifyingEmail, setVerifyingEmail] = useState(false);

  const isAccountVerified = userEmailVerified || !!userPhone;

  useEffect(() => {
    let active = true;
    void isBiometricSupported().then((ok) => {
      if (active) setBiometricSupported(ok);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const cred = getStoredBiometricCredential();
    setHasBiometricForUser(!!userUid && !!cred && cred.uid === userUid);
  }, [userUid]);

  useEffect(() => {
    const hint = getLastAuthHint();
    if (userProfile) {
      setFullName(userProfile.fullName || '');
      setCompanyName(userProfile.companyName || '');
      setDetailedAddress(userProfile.detailedAddress || '');
      setPhone(userProfile.phone || userPhone || hint.phone || '');
      setEmail(userProfile.email || userEmail || hint.email || '');
    } else if (userUid) {
      setFullName(userDisplayName || hint.displayName || '');
      setPhone(userPhone || hint.phone || '');
      setEmail(userEmail || hint.email || '');
    }
  }, [userProfile, userUid, userDisplayName, userEmail, userPhone]);

  async function handleSwitchAccount() {
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      setBiometricSessionUnlocked(false);
      await signOut(auth);
    } catch (err) {
      console.error(err);
    }
  }

  async function handleUnlockWithFingerprint() {
    setBiometricLoading(true);
    setErrorMsg(null);
    try {
      const result = await verifyFingerprintCredential();
      if (!result.ok) {
        setErrorMsg(result.error || 'تعذر التحقق من بصمة الإصبع.');
        return;
      }
      onBiometricUnlocked();
    } finally {
      setBiometricLoading(false);
    }
  }

  async function handleQuickEnrollFingerprint() {
    if (!userUid) return;
    setBiometricLoading(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const providerId = auth.currentUser?.providerData?.[0]?.providerId;
      const provider: 'google' | 'password' | 'phone' =
        providerId === 'password'
          ? 'password'
          : providerId === 'phone'
          ? 'phone'
          : 'google';
      const result = await enrollFingerprintCredential({
        uid: userUid,
        email: userEmail || userProfile?.email || userPhone || userUid,
        displayName: userProfile?.fullName || userDisplayName || 'عميل سند',
        provider,
      });
      if (!result.ok) {
        setErrorMsg(result.error || 'تعذر تفعيل بصمة الإصبع.');
        return;
      }
      setHasBiometricForUser(true);
      setInfoMsg('تم تفعيل الدخول ببصمة الإصبع على هذا الجهاز بنجاح.');
    } finally {
      setBiometricLoading(false);
    }
  }

  async function handleResendEmailVerification() {
    if (!auth.currentUser) return;
    setVerifyingEmail(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      await sendEmailVerification(auth.currentUser);
      setInfoMsg('تم إعادة إرسال رابط تفعيل البريد الإلكتروني. يرجى مراجعة بريدك الوارد.');
    } catch {
      setErrorMsg('يرجى الانتظار قليلاً قبل طلب إرسال رابط تفعيل جديد.');
    } finally {
      setVerifyingEmail(false);
    }
  }

  async function handleRefreshVerificationStatus() {
    if (!auth.currentUser) return;
    setVerifyingEmail(true);
    setErrorMsg(null);
    try {
      await auth.currentUser.reload();
      if (auth.currentUser.emailVerified) {
        window.location.reload();
      } else {
        setInfoMsg('لم يتم تأكيد البريد بعد. اضغط على الرابط المرسل إلى إيميلك ثم حاول مرة أخرى.');
      }
    } catch {
      setErrorMsg('تعذر تحديث حالة التحقق حالياً.');
    } finally {
      setVerifyingEmail(false);
    }
  }

  async function handleCompleteProfileAndEnter(e: React.FormEvent) {
    e.preventDefault();
    if (!userUid) return;

    const cleanName = fullName.trim();
    const cleanCompany = companyName.trim();
    const cleanAddress = detailedAddress.trim();
    const cleanPhone = phone.trim();
    const cleanEmail = email.trim();

    if (cleanName.length < 2 || cleanName.length > 120) {
      setErrorMsg('يرجى إدخال الاسم الكامل بشكل صحيح (حرفان على الأقل).');
      return;
    }
    if (cleanCompany.length === 1 || cleanCompany.length > 140) {
      setErrorMsg('اسم الشركة (إن وجد) يجب أن يكون حرفين على الأقل أو اتركه فارغاً للدفع عند الاستلام فقط.');
      return;
    }
    if (cleanAddress.length < 5 || cleanAddress.length > 400) {
      setErrorMsg('يرجى إدخال العنوان بالتفصيل (5 أحرف على الأقل).');
      return;
    }
    if (cleanPhone.length < 8 || cleanPhone.length > 25) {
      setErrorMsg('يرجى إدخال رقم تليفون صحيح (8 أرقام على الأقل).');
      return;
    }
    if (cleanEmail.length < 5 || !cleanEmail.includes('@')) {
      setErrorMsg('يرجى إدخال بريد إلكتروني صحيح.');
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    const path = `users/${userUid}`;

    try {
      const normalizedPhone = normalizePhoneNumber(cleanPhone);
      await claimUniquePhoneForUser(userUid, normalizedPhone, userProfile?.phone);

      await setDoc(doc(db, 'users', userUid), {
        uid: userUid,
        fullName: cleanName,
        companyName: cleanCompany,
        detailedAddress: cleanAddress,
        phone: normalizedPhone,
        email: cleanEmail,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      saveLastAuthHint({
        email: cleanEmail,
        phone: normalizedPhone,
        displayName: cleanName,
      });
      if (!hasReceivedWelcomeNotification(userUid)) {
        const welcomeRes = await showWelcomeAccountNotification(cleanName, {
          requestPermissionIfDefault: true,
        });
        saveWelcomeNotificationRecord({
          uid: userUid,
          userName: welcomeRes.cleanName,
          message: welcomeRes.body,
          sentAtMs: Date.now(),
          read: false,
          toastShown: false,
        });
      }
      onEnterSite();
    } catch (err) {
      if (err instanceof Error && err.message.includes('رقم التليفون')) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('حدث خطأ أثناء حفظ البيانات. يرجى التحقق من المدخلات والمحاولة مرة أخرى.');
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    } finally {
      setSaving(false);
    }
  }

  const isHonoraryOwner = !isSiteOwner && userEmailVerified && isHonoraryOwnerEmail(userEmail);

  const roleText = isSiteOwner || isHonoraryOwner
    ? 'صاحب الموقع'
    : isSupervisor
    ? 'مشرف متجر معتمد'
    : userProfile?.companyName?.trim()
    ? 'عميل / موظف مسجل'
    : 'عميل فردي (دفع عند الاستلام فقط)';

  return (
    <div
      dir={dir}
      className="min-h-[100dvh] w-full bg-[#F4F5F6] flex flex-col items-center justify-center px-4 py-8 sm:px-6"
    >
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-lg mx-auto space-y-5"
      >
        {/* Brand Identity Top Anchor */}
        <div className="flex flex-col items-center text-center">
          <div className="w-52 sm:w-60 h-28 sm:h-32 px-5 py-3 rounded-2xl bg-white sanad-light-surface border border-slate-200/80 shadow-xs overflow-hidden flex items-center justify-center">
            <img
              src={SANAD_LOGO_URL}
              alt="شعار سند"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain object-center mx-auto"
            />
          </div>
          <p className="mt-2.5 text-xs font-semibold text-[#C86D24]">
            شركة سند للتوريدات والتجارة الإلكترونية · طبقاً لأحكام الشريعة الإسلامية
          </p>
        </div>

        {/* Main Auth Card */}
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-100 bg-[#F8F9FA] text-center space-y-2.5">
            <div className="flex items-center justify-between gap-2 -mt-1">
              <LanguageToggleButton variant="pill" />
              {!userUid && authReady && onBrowseAsGuest ? (
                <button
                  type="button"
                  onClick={onBrowseAsGuest}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-amber-50 border border-slate-200 hover:border-[#C86D24] text-xs font-bold text-[#13202C] hover:text-[#C86D24] shadow-2xs transition-colors cursor-pointer"
                >
                  <Eye className="w-4 h-4 text-[#C86D24]" />
                  <span>تصفح كزائر</span>
                </button>
              ) : (
                <span />
              )}
            </div>
            <h1 className="font-display text-xl font-bold text-[#13202C]">
              {!userUid
                ? 'تسجيل الدخول إلى متجر سند'
                : biometricLocked
                ? 'افتح حسابك ببصمة الإصبع'
                : !isAccountVerified
                ? 'تأكيد البريد الإلكتروني'
                : userProfile
                ? 'مرحباً بعودتك إلى سند'
                : 'استكمال بيانات حسابك للدخول'}
            </h1>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed">
              {!userUid
                ? 'سجّل دخولك بحسابك أو أنشئ حساباً جديداً — يتم حفظ تسجيل الدخول تلقائياً لراحتك.'
                : biometricLocked
                ? 'حسابك محفوظ على هذا الجهاز — أكّد هويتك ببصمة الإصبع للدخول المباشر.'
                : !isAccountVerified
                ? 'أرسلنا رابط تفعيل إلى بريدك الإلكتروني لحماية حسابك وطلباتك.'
                : userProfile
                ? 'حسابك موثّق وجاهز — اضغط للدخول مباشرة إلى المتجر ومتابعة طلباتك.'
                : 'أدخل بياناتك وعنوان التوصيل مرة واحدة (اسم الشركة اختياري إن وجد — بدون شركة تتسوق بكاش أو إنستا باي / المحافظ أو الفيزا).'}
            </p>
          </div>

          <div className="p-6 sm:p-7">
            {!authReady || (userUid && !profileLoaded) ? (
              <div className="py-10 flex flex-col items-center justify-center gap-3 text-center">
                <div className="w-9 h-9 rounded-full border-2 border-slate-200 border-t-[#C86D24] animate-spin" />
                <p className="text-xs font-medium text-slate-500">جاري التحقق من حالة الحساب...</p>
              </div>
            ) : !userUid ? (
              /* STEP 1: SIGN IN / REGISTER / FORGOT PASSWORD / FINGERPRINT */
              <div className="space-y-5">
                <AuthFormPanel />

                {onBrowseAsGuest && (
                  <div className="space-y-3 pt-1">
                    <div className="relative flex items-center justify-center">
                      <div className="w-full border-t border-slate-200" />
                      <span className="px-3 bg-white text-[11px] font-semibold text-slate-400 shrink-0">
                        أو شاهد التطبيق أولاً
                      </span>
                      <div className="w-full border-t border-slate-200" />
                    </div>
                    <button
                      type="button"
                      onClick={onBrowseAsGuest}
                      className="w-full flex items-center justify-center gap-2.5 py-3 px-5 rounded-xl border-2 border-dashed border-[#C86D24]/50 bg-amber-50/60 hover:bg-amber-50 hover:border-[#C86D24] text-[#13202C] transition-colors cursor-pointer"
                    >
                      <span className="w-8 h-8 rounded-lg bg-[#13202C] text-[#F59E0B] flex items-center justify-center shrink-0">
                        <Eye className="w-4 h-4" />
                      </span>
                      <span className="text-right">
                        <span className="block text-sm font-extrabold text-[#13202C]">
                          تصفح كزائر
                        </span>
                        <span className="block text-[11px] text-slate-600">
                          شاهد المنتجات والعروض والمطاعم بحرية بدون تسجيل دخول
                        </span>
                      </span>
                    </button>
                  </div>
                )}

                <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-right">
                  <div className="bg-[#F8F9FA] border border-slate-200/70 rounded-xl p-3 space-y-1">
                    <CreditCard className="w-4 h-4 text-[#C86D24]" />
                    <div className="text-xs font-bold text-[#13202C]">سداد ميسر</div>
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      عند الاستلام أو عند المرتب أو تقسيط 3 شهور
                    </p>
                  </div>
                  <div className="bg-[#F8F9FA] border border-slate-200/70 rounded-xl p-3 space-y-1">
                    <PackageCheck className="w-4 h-4 text-[#C86D24]" />
                    <div className="text-xs font-bold text-[#13202C]">تتبع مباشر</div>
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      متابعة فورية لمراحل طلبك حتى باب المنزل
                    </p>
                  </div>
                  <div className="bg-[#F8F9FA] border border-slate-200/70 rounded-xl p-3 space-y-1">
                    <ShieldCheck className="w-4 h-4 text-[#C86D24]" />
                    <div className="text-xs font-bold text-[#13202C]">أمان كامل</div>
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      دخول تلقائي محفوظ ودعم بصمة الإصبع
                    </p>
                  </div>
                </div>
              </div>
            ) : biometricLocked ? (
              /* STEP 1.5: BIOMETRIC FINGERPRINT QUICK-UNLOCK GATE */
              <div className="space-y-5 text-center">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-[#13202C] text-[#F59E0B] flex items-center justify-center shadow-sm">
                  <Fingerprint className="w-9 h-9" />
                </div>

                <div className="space-y-1">
                  <div className="font-bold text-sm text-[#13202C]">
                    {userProfile?.fullName || userDisplayName || 'عميل سند'}
                  </div>
                  <div className="text-xs text-slate-500" dir="ltr">
                    {userEmail || userPhone}
                  </div>
                </div>

                {errorMsg && (
                  <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">
                    {errorMsg}
                  </p>
                )}

                <button
                  type="button"
                  disabled={biometricLoading}
                  onClick={handleUnlockWithFingerprint}
                  className="w-full inline-flex items-center justify-center gap-2.5 py-3.5 px-6 bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-sm font-bold rounded-xl disabled:opacity-50 transition-colors cursor-pointer shadow-xs"
                >
                  <Fingerprint className="w-5 h-5" />
                  <span>
                    {biometricLoading ? 'جاري قراءة البصمة...' : 'فتح الحساب ببصمة الإصبع'}
                  </span>
                </button>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={onBiometricUnlocked}
                    className="flex-1 py-2.5 px-3 text-xs font-semibold text-[#13202C] bg-[#F8F9FA] border border-slate-200 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    المتابعة بدون بصمة
                  </button>
                  <button
                    type="button"
                    onClick={handleSwitchAccount}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl hover:bg-rose-100 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>تسجيل الخروج</span>
                  </button>
                </div>
              </div>
            ) : !isAccountVerified ? (
              /* EMAIL VERIFICATION NOTICE FOR NEW EMAIL/PASSWORD REGISTRATIONS */
              <div className="space-y-4 text-center">
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-900 leading-relaxed space-y-1.5">
                  <div className="font-bold">يرجى تفعيل بريدك الإلكتروني ({userEmail})</div>
                  <p>
                    افتح رسالة التفعيل المرسلة من متجر سند ثم اضغط «تأكيد التفعيل» للتمكن من حفظ
                    بياناتك وإرسال الطلبات بأمان.
                  </p>
                </div>

                {errorMsg && (
                  <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">
                    {errorMsg}
                  </p>
                )}
                {infoMsg && (
                  <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                    {infoMsg}
                  </p>
                )}

                <button
                  type="button"
                  disabled={verifyingEmail}
                  onClick={handleRefreshVerificationStatus}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-sm font-bold rounded-xl disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <RefreshCw className={`w-4 h-4 ${verifyingEmail ? 'animate-spin' : ''}`} />
                  <span>تم التفعيل — تحديث والدخول الآن</span>
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={verifyingEmail}
                    onClick={handleResendEmailVerification}
                    className="flex-1 py-2.5 px-4 text-xs font-semibold text-[#13202C] bg-[#F8F9FA] border border-slate-200 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    إعادة إرسال رابط التفعيل
                  </button>
                  <button
                    type="button"
                    onClick={onEnterSite}
                    className="flex-1 py-2.5 px-4 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    تصفح المتجر أولاً
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleSwitchAccount}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-rose-700 hover:underline cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>تسجيل الخروج واستخدام حساب آخر</span>
                </button>
              </div>
            ) : userProfile ? (
              /* RETURNING AUTHENTICATED USER WITH PROFILE */
              <div className="space-y-4">
                <div className="bg-[#F8F9FA] border border-slate-200 rounded-xl p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-[#13202C] text-[#F59E0B] flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-[#13202C] truncate">
                        {userProfile.fullName || userDisplayName || 'عميل سند'}
                      </div>
                      <div className="text-xs text-slate-500 truncate">
                        {userEmail || userPhone}
                      </div>
                      <div className="text-[11px] font-semibold text-[#C86D24] mt-0.5">
                        {roleText}
                        {userProfile.companyName?.trim() ? ` · ${userProfile.companyName}` : ''}
                      </div>
                    </div>
                  </div>
                </div>

                {errorMsg && (
                  <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">
                    {errorMsg}
                  </p>
                )}
                {infoMsg && (
                  <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                    {infoMsg}
                  </p>
                )}

                <button
                  type="button"
                  onClick={onEnterSite}
                  className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-6 bg-[#C86D24] text-white text-sm font-bold rounded-xl hover:bg-[#AE5D1D] transition-colors cursor-pointer shadow-xs"
                >
                  <span>الدخول إلى الموقع الآن</span>
                  <ArrowLeft className="w-4 h-4" />
                </button>

                {biometricSupported && !hasBiometricForUser && (
                  <button
                    type="button"
                    disabled={biometricLoading}
                    onClick={handleQuickEnrollFingerprint}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-bold text-[#13202C] bg-amber-50 border border-amber-200 rounded-xl hover:bg-amber-100/70 transition-colors cursor-pointer"
                  >
                    <Fingerprint className="w-4 h-4 text-[#C86D24]" />
                    <span>
                      {biometricLoading
                        ? 'جاري ربط البصمة...'
                        : 'تفعيل الدخول ببصمة الإصبع على هذا الجهاز'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleSwitchAccount}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>تسجيل الخروج / حساب آخر</span>
                </button>
              </div>
            ) : (
              /* FIRST-TIME AUTHENTICATED USER: COMPLETE PROFILE OR CONTINUE */
              <form onSubmit={handleCompleteProfileAndEnter} className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 text-xs">
                  <span className="text-slate-500 truncate">
                    الحساب: <strong className="text-[#13202C]">{userEmail || userPhone}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={handleSwitchAccount}
                    className="inline-flex items-center gap-1 text-slate-500 hover:text-rose-700 font-semibold cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>تسجيل الخروج</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1">
                      <User className="w-3.5 h-3.5 text-slate-400" />
                      <span>الاسم الكامل (رباعي)</span>
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={120}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="أدخل اسمك الرباعي كما هو موضح بالبطاقة"
                      className="w-full text-sm px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
                    />
                    <p className="mt-1.5 text-[11px] font-semibold text-[#B45309] bg-amber-50 border border-amber-200/80 rounded-md px-2.5 py-1">
                      ملحوظة: يرجى إدخال الاسم رباعي كما هو موضح بالبطاقة
                    </p>
                  </div>

                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1">
                      <Building2 className="w-3.5 h-3.5 text-slate-400" />
                      <span>اسم الشركة التابع لها</span>
                      <span className="text-[10px] font-bold text-slate-500 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded-md">
                        إن وجد
                      </span>
                    </label>
                    <input
                      type="text"
                      maxLength={140}
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="اتركه فارغاً للدفع كاش أو إنستا باي / محافظ أو فيزا"
                      className="w-full text-sm px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
                    />
                    <p className="mt-1.5 text-[11px] text-slate-500 leading-relaxed">
                      اختياري: بدون شركة يمكنك التسوق وطلب كل المنتجات بـ{' '}
                      <strong className="text-[#13202C]">
                        كاش عند الاستلام أو إنستا باي / المحافظ الإلكترونية أو الفيزا
                      </strong>{' '}
                      بدون حد ائتماني.
                    </p>
                  </div>
                </div>

                <div>
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    <span>العنوان بالتفصيل</span>
                  </label>
                  <textarea
                    rows={2}
                    required
                    minLength={5}
                    maxLength={400}
                    value={detailedAddress}
                    onChange={(e) => setDetailedAddress(e.target.value)}
                    placeholder="المحافظة، الحي، الشارع، رقم العقار والدور"
                    className="w-full text-sm px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white resize-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1">
                      <Phone className="w-3.5 h-3.5 text-slate-400" />
                      <span>رقم التليفون</span>
                    </label>
                    <input
                      type="tel"
                      required
                      minLength={8}
                      maxLength={25}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="01000000000"
                      dir="ltr"
                      className="w-full text-sm text-right font-mono-nums px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1">
                      <Mail className="w-3.5 h-3.5 text-slate-400" />
                      <span>الإيميل</span>
                    </label>
                    <input
                      type="email"
                      required
                      minLength={5}
                      maxLength={160}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@company.com"
                      dir="ltr"
                      className="w-full text-sm text-right px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
                    />
                  </div>
                </div>

                {errorMsg && (
                  <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3">
                    {errorMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 px-6 bg-[#C86D24] text-white text-sm font-bold rounded-xl hover:bg-[#AE5D1D] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <span>{saving ? 'جاري الحفظ...' : 'حفظ البيانات والدخول إلى الموقع'}</span>
                  <ArrowLeft className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={onEnterSite}
                  className="w-full py-2 text-xs font-semibold text-slate-500 hover:text-[#13202C] transition-colors cursor-pointer"
                >
                  تخطي الآن والدخول للمتجر (يمكنك استكمال البيانات لاحقاً)
                </button>
              </form>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 text-[11px] text-slate-500">
          <span>
            © {new Date().getFullYear()} شركة سند للتوريدات والتجارة الإلكترونية (تأسست 2022)
          </span>
          <span>·</span>
          {onOpenPrivacy ? (
            <button
              type="button"
              onClick={onOpenPrivacy}
              className="font-semibold text-[#C86D24] hover:underline cursor-pointer"
            >
              سياسة الخصوصية وحذف الحساب
            </button>
          ) : (
            <a
              href="/privacy.html"
              className="font-semibold text-[#C86D24] hover:underline"
            >
              سياسة الخصوصية وحذف الحساب
            </a>
          )}
        </div>
      </motion.div>
    </div>
  );
}
