import React, { useEffect, useState } from 'react';
import {
  deleteUser,
  reauthenticateWithPopup,
  sendPasswordResetEmail,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  AlertTriangle,
  Bell,
  Building2,
  CheckCircle2,
  Fingerprint,
  KeyRound,
  LocateFixed,
  LogOut,
  Mail,
  MapPin,
  Moon,
  Phone,
  ShieldCheck,
  Sun,
  Trash2,
  User,
} from 'lucide-react';
import {
  applyAuthPersistence,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { SANAD_LOGO_URL } from '../data/catalogData';
import { FEATURE_FLAGS } from '../utils/featureFlags';
import { EmployeeVerification, Order, ReferralClaimDoc, UserProfile } from '../types';
import {
  clearBiometricCredential,
  enrollFingerprintCredential,
  getAutoLoginEnabled,
  getLastAuthHint,
  getStoredBiometricCredential,
  isBiometricSupported,
  saveLastAuthHint,
  setAutoLoginEnabled,
  setBiometricSessionUnlocked,
  StoredBiometricCredential,
  verifyFingerprintCredential,
} from '../utils/biometricAuth';
import {
  claimUniquePhoneForUser,
  normalizePhoneNumber,
  releaseEmployeeVerificationLocksIfOwned,
  releaseUniquePhoneIfOwned,
} from '../utils/identityUniqueness';
import { AuthFormPanel } from './AuthFormPanel';
import { DigitalEmployeeCard } from './DigitalEmployeeCard';
import { EmployeeCreditStatement } from './EmployeeCreditStatement';
import { EmployeeVerificationCard } from './EmployeeVerificationCard';
import { LinkedDevicesPanel } from './LinkedDevicesPanel';
import { LoyaltyRewardsView } from './LoyaltyRewardsView';
import { LoyaltySummary } from '../utils/loyaltyPoints';
import { ClaimReferralResult } from '../hooks/useLoyaltyPoints';
import { logUserActivity } from '../utils/accountSecurity';
import {
  captureCurrentGpsLocation,
  getNotificationPreferences,
  NotificationPreferenceKey,
  NotificationPreferences,
  saveNotificationPreferences,
  triggerHaptic,
} from '../utils/appExperience';

interface CustomerAuthViewProps {
  userUid: string | null;
  userEmail: string | null;
  userDisplayName: string | null;
  userProfile: UserProfile | null;
  employeeVerification: EmployeeVerification | null;
  isSupervisor: boolean;
  isSiteOwner: boolean;
  customerOrders: Order[];
  onProfileSaved: () => void;
  onOpenPrivacy: () => void;
  onGoToTrackOrders: () => void;
  onOpenActivityLog?: () => void;
  darkMode?: boolean;
  onToggleDarkMode?: () => void;
  loyaltySummary?: LoyaltySummary;
  personalReferralCode?: string;
  myReferralClaim?: ReferralClaimDoc | null;
  claimingReferral?: boolean;
  onClaimReferralCode?: (code: string) => Promise<ClaimReferralResult>;
  onOpenLoyaltyPage?: () => void;
}

export function CustomerAuthView({
  userUid,
  userEmail,
  userDisplayName,
  userProfile,
  employeeVerification,
  isSupervisor,
  isSiteOwner,
  customerOrders,
  onProfileSaved,
  onOpenPrivacy,
  onGoToTrackOrders,
  onOpenActivityLog,
  darkMode = false,
  onToggleDarkMode,
  loyaltySummary,
  personalReferralCode = '',
  myReferralClaim = null,
  claimingReferral = false,
  onClaimReferralCode,
  onOpenLoyaltyPage,
}: CustomerAuthViewProps) {
  const [fullName, setFullName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [detailedAddress, setDetailedAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Auto-Login & Biometric Fingerprint Security Settings
  const [autoLoginEnabled, setAutoLoginState] = useState<boolean>(() => getAutoLoginEnabled());
  const [biometricSupported, setBiometricSupported] = useState(false);
  const [storedBiometric, setStoredBiometric] = useState<StoredBiometricCredential | null>(() =>
    getStoredBiometricCredential()
  );
  const [securityLoading, setSecurityLoading] = useState(false);
  const [securityFeedback, setSecurityFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Store-compliant Self-Service Account Deletion state
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // GPS address capture & granular notification preferences
  const [capturingGps, setCapturingGps] = useState(false);
  const [gpsFeedback, setGpsFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [notifPrefs, setNotifPrefs] = useState<NotificationPreferences>(() =>
    getNotificationPreferences()
  );

  function handleToggleNotifPref(key: NotificationPreferenceKey) {
    triggerHaptic('light');
    setNotifPrefs((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      saveNotificationPreferences(next);
      return next;
    });
  }

  async function handleCaptureAddressGps() {
    setCapturingGps(true);
    setGpsFeedback(null);
    try {
      const res = await captureCurrentGpsLocation();
      setDetailedAddress((prev) => {
        const cleaned = prev
          .replace(/📍 موقع GPS: https:\/\/maps\.google\.com\/\?q=[^\s]+/g, '')
          .trim();
        return (cleaned ? `${cleaned}\n${res.formattedSnippet}` : res.formattedSnippet).slice(
          0,
          400
        );
      });
      setGpsFeedback({
        type: 'success',
        text: `تم إدراج موقعك الجغرافي بدقة (~${res.accuracyMeters} م). اضغط «حفظ بيانات العميل» لتثبيته.`,
      });
    } catch (err) {
      setGpsFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذر تحديد الموقع الجغرافي حالياً.',
      });
    } finally {
      setCapturingGps(false);
    }
  }

  useEffect(() => {
    let active = true;
    void isBiometricSupported().then((ok) => {
      if (active) setBiometricSupported(ok);
    });
    setStoredBiometric(getStoredBiometricCredential());
    return () => {
      active = false;
    };
  }, [userUid]);

  useEffect(() => {
    const hint = getLastAuthHint();
    if (userProfile) {
      setFullName(userProfile.fullName || '');
      setCompanyName(userProfile.companyName || '');
      setDetailedAddress(userProfile.detailedAddress || '');
      setPhone(userProfile.phone || hint.phone || '');
      setEmail(userProfile.email || userEmail || hint.email || '');
    } else if (userUid) {
      setFullName(userDisplayName || hint.displayName || '');
      setPhone(auth.currentUser?.phoneNumber || hint.phone || '');
      setEmail(userEmail || hint.email || '');
    }
  }, [userProfile, userUid, userDisplayName, userEmail]);

  const isFingerprintActiveForThisAccount =
    !!userUid && !!storedBiometric && storedBiometric.uid === userUid;

  const isPasswordProvider = auth.currentUser?.providerData?.some(
    (p) => p.providerId === 'password'
  );

  async function handleSignOut() {
    setBiometricSessionUnlocked(false);
    await signOut(auth);
    setSuccessMsg(null);
  }

  function handleToggleAutoLogin(next: boolean) {
    setAutoLoginState(next);
    setAutoLoginEnabled(next);
    void applyAuthPersistence(next);
    void logUserActivity(userUid, {
      category: 'security',
      actionType: 'autologin_changed',
      title: next ? 'تفعيل حفظ تسجيل الدخول تلقائياً' : 'إيقاف حفظ تسجيل الدخول تلقائياً',
      details: next
        ? 'تم تفعيل بقاء الجلسة مفتوحة تلقائياً على هذا الجهاز.'
        : 'تم إيقاف الحفظ التلقائي للجلسة على هذا الجهاز لزيادة الأمان.',
      status: 'success',
      userProfile,
    });
    setSecurityFeedback({
      type: 'success',
      text: next
        ? 'تم تفعيل حفظ تسجيل الدخول تلقائياً — سيبقى حسابك مفتوحاً عند العودة للتطبيق.'
        : 'تم إيقاف الحفظ التلقائي — ستحتاج لتسجيل الدخول عند إغلاق المتصفح.',
    });
  }

  async function handleEnableFingerprint() {
    if (!userUid) return;
    setSecurityLoading(true);
    setSecurityFeedback(null);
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
        email: userEmail || userProfile?.email || auth.currentUser?.phoneNumber || userUid,
        displayName: userProfile?.fullName || userDisplayName || 'عميل سند',
        provider,
      });
      if (!result.ok || !result.credential) {
        setSecurityFeedback({
          type: 'error',
          text: result.error || 'تعذر تفعيل بصمة الإصبع على هذا الجهاز.',
        });
        return;
      }
      setStoredBiometric(result.credential);
      void logUserActivity(userUid, {
        category: 'security',
        actionType: 'biometric_enabled',
        title: 'تفعيل الدخول ببصمة الإصبع / الوجه',
        details: 'تم ربط مستشعر البصمة في هذا الجهاز لتأمين الدخول السريع للحساب.',
        status: 'success',
        userProfile,
      });
      setSecurityFeedback({
        type: 'success',
        text: 'تم تفعيل الدخول ببصمة الإصبع بنجاح! سيُطلب تأكيد بصمتك بسرعة عند فتح التطبيق لاحقاً.',
      });
    } finally {
      setSecurityLoading(false);
    }
  }

  async function handleTestFingerprint() {
    setSecurityLoading(true);
    setSecurityFeedback(null);
    try {
      const result = await verifyFingerprintCredential();
      if (result.ok) {
        setSecurityFeedback({
          type: 'success',
          text: 'تم التحقق من بصمة الإصبع بنجاح — الميزة تعمل بكفاءة على جهازك.',
        });
      } else {
        setSecurityFeedback({
          type: 'error',
          text: result.error || 'فشل التحقق من بصمة الإصبع.',
        });
      }
    } finally {
      setSecurityLoading(false);
    }
  }

  function handleDisableFingerprint() {
    clearBiometricCredential();
    setStoredBiometric(null);
    void logUserActivity(userUid, {
      category: 'security',
      actionType: 'biometric_disabled',
      title: 'إلغاء ربط بصمة الإصبع عن الجهاز',
      details: 'تمت إزالة بيانات الدخول السريع بالبصمة من هذا الجهاز.',
      status: 'warning',
      userProfile,
    });
    setSecurityFeedback({
      type: 'success',
      text: 'تم إلغاء ربط بصمة الإصبع عن هذا الجهاز.',
    });
  }

  async function handleSendResetFromAccount() {
    const target = userEmail || email.trim();
    if (!target) return;
    setSecurityLoading(true);
    setSecurityFeedback(null);
    try {
      await sendPasswordResetEmail(auth, target);
      void logUserActivity(userUid, {
        category: 'security',
        actionType: 'password_reset_requested',
        title: 'طلب إرسال رابط تغيير كلمة السر',
        details: `تم إرسال رابط إعادة تعيين كلمة السر إلى البريد الإلكتروني (${target}).`,
        status: 'warning',
        userProfile,
      });
      setSecurityFeedback({
        type: 'success',
        text: `تم إرسال رابط تغيير كلمة السر إلى بريدك الإلكتروني (${target}).`,
      });
    } catch {
      setSecurityFeedback({
        type: 'error',
        text: 'تعذر إرسال رابط تغيير كلمة السر حالياً. يرجى المحاولة لاحقاً.',
      });
    } finally {
      setSecurityLoading(false);
    }
  }

  async function handleDeleteMyAccount() {
    const currentUser = auth.currentUser;
    if (!currentUser || !userUid || isSiteOwner) return;

    setDeletingAccount(true);
    setDeleteError(null);

    try {
      // 1. Delete customer's saved wishlist items
      try {
        const wishlistSnap = await getDocs(
          query(collection(db, 'wishlistItems'), where('userId', '==', userUid))
        );
        await Promise.all(wishlistSnap.docs.map((d) => deleteDoc(d.ref)));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, 'wishlistItems');
      }

      // 1b. Delete customer's saved recurring shopping lists
      try {
        const listsSnap = await getDocs(
          query(collection(db, 'shoppingLists'), where('userId', '==', userUid))
        );
        await Promise.all(listsSnap.docs.map((d) => deleteDoc(d.ref)));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, 'shoppingLists');
      }

      // 1c. Delete customer's smart restock reminders
      try {
        const remindersSnap = await getDocs(
          query(collection(db, 'restockReminders'), where('userId', '==', userUid))
        );
        await Promise.all(remindersSnap.docs.map((d) => deleteDoc(d.ref)));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, 'restockReminders');
      }

      // 2. Delete customer's verification record & release uniqueness locks
      await releaseEmployeeVerificationLocksIfOwned(userUid, employeeVerification);
      await releaseUniquePhoneIfOwned(userUid, userProfile?.phone);
      if (employeeVerification) {
        try {
          await deleteDoc(doc(db, 'employeeVerifications', userUid));
        } catch {
          // Best-effort cleanup
        }
      }

      // 2a. Clean up user's linked devices & activity log subcollections
      try {
        const [devicesSnap, logsSnap] = await Promise.all([
          getDocs(collection(db, 'users', userUid, 'devices')),
          getDocs(collection(db, 'users', userUid, 'activityLogs')),
        ]);
        await Promise.all([
          ...devicesSnap.docs.map((d) => deleteDoc(d.ref)),
          ...logsSnap.docs.map((d) => deleteDoc(d.ref)),
        ]);
      } catch {
        // Best-effort subcollection cleanup
      }

      // 2b. Delete customer's personal profile document in Firestore
      try {
        await deleteDoc(doc(db, 'users', userUid));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `users/${userUid}`);
      }

      // 3. Clear local cart, biometric key & saved preferences
      clearBiometricCredential();
      try {
        window.localStorage.removeItem('sanad_cart_v1');
        window.localStorage.removeItem('sanad_guest_wishlist');
        window.localStorage.removeItem('sanad_guest_restock_reminders_v1');
      } catch {
        // Ignore storage errors
      }

      // 4. Delete Firebase Auth account (with automatic re-auth if required)
      try {
        await deleteUser(currentUser);
      } catch (authErr: unknown) {
        const code = (authErr as { code?: string })?.code;
        if (code === 'auth/requires-recent-login') {
          await reauthenticateWithPopup(currentUser, googleProvider);
          await deleteUser(currentUser);
        } else {
          throw authErr;
        }
      }

      setConfirmDeleteOpen(false);
    } catch (err) {
      console.error(err);
      setDeleteError(
        'تعذر إتمام حذف الحساب حالياً. يرجى إعادة تسجيل الدخول لتأكيد هويتك ثم المحاولة مرة أخرى.'
      );
    } finally {
      setDeletingAccount(false);
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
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
    setSuccessMsg(null);
    const path = `users/${userUid}`;

    try {
      const normalizedPhone = normalizePhoneNumber(cleanPhone);
      await claimUniquePhoneForUser(userUid, normalizedPhone, userProfile?.phone);

      const ref = doc(db, 'users', userUid);
      if (userProfile) {
        await updateDoc(ref, {
          fullName: cleanName,
          companyName: cleanCompany,
          detailedAddress: cleanAddress,
          phone: normalizedPhone,
          email: cleanEmail,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          uid: userUid,
          fullName: cleanName,
          companyName: cleanCompany,
          detailedAddress: cleanAddress,
          phone: normalizedPhone,
          email: cleanEmail,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      saveLastAuthHint({
        email: cleanEmail,
        phone: normalizedPhone,
        displayName: cleanName,
      });
      const prevCompany = (userProfile?.companyName || '').trim();
      const companyChanged = Boolean(userProfile) && prevCompany !== cleanCompany;
      void logUserActivity(userUid, {
        category: 'permission',
        actionType: companyChanged ? 'company_changed' : 'profile_updated',
        title: companyChanged
          ? 'تعديل جهة العمل وصلاحيات الدفع الآجل'
          : userProfile
            ? 'تحديث بيانات الحساب والعنوان'
            : 'إنشاء وتفعيل ملف الحساب الشخصي',
        details: companyChanged
          ? `تم تغيير جهة العمل من «${prevCompany || 'حساب فردي'}» إلى «${cleanCompany || 'حساب فردي'}».`
          : `الاسم: ${cleanName} · الهاتف: ${normalizedPhone}`,
        status: 'success',
        userProfile,
      });
      setSuccessMsg('تم حفظ بيانات حساب العميل بنجاح. يمكنك الآن الطلب ومتابعة طلباتك بكل سهولة.');
      onProfileSaved();
    } catch (err) {
      if (err instanceof Error && err.message.includes('رقم التليفون')) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('حدث خطأ أثناء حفظ البيانات. يرجى التحقق من المدخلات والمحاولة مرة أخرى.');
        handleFirestoreError(err, userProfile ? OperationType.UPDATE : OperationType.CREATE, path);
      }
    } finally {
      setSaving(false);
    }
  }

  const hasSavedCompany = Boolean(userProfile?.companyName && userProfile.companyName.trim().length >= 2);
  const hasAnyCreditActivity = customerOrders.some(
    (o) => o.status !== 'cancelled' && (o.paymentMethod === 'salary' || o.paymentMethod === 'installment3')
  );

  const roleText = isSiteOwner
    ? 'صاحب الموقع (صلاحيات كاملة)'
    : isSupervisor
    ? 'مشرف متجر معتمد'
    : hasSavedCompany
    ? 'عميل / موظف مسجل'
    : 'عميل فردي (كاش · إنستا باي / محافظ · فيزا)';

  return (
    <div className="max-w-2xl mx-auto py-4 space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-6 border-b border-slate-200 bg-[#F8F9FA] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-24 h-14 px-2 py-1.5 rounded-xl bg-white sanad-light-surface border border-slate-200/70 overflow-hidden flex items-center justify-center shrink-0">
              <img
                src={SANAD_LOGO_URL}
                alt="شعار سند"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain object-center"
              />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold text-[#13202C]">
                تسجيل دخول وبيانات العميل
              </h1>
              <p className="text-xs text-slate-600 mt-0.5">
                شركة سند للتوريدات والتجارة الإلكترونية · طبقاً لأحكام الشريعة الإسلامية
              </p>
            </div>
          </div>

          {userUid && (
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-center"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>تسجيل الخروج</span>
            </button>
          )}
        </div>

        {/* Body */}
        <div className="p-6 sm:p-8">
          {!userUid ? (
            <div className="max-w-md mx-auto">
              <AuthFormPanel />
            </div>
          ) : (
            <form onSubmit={handleSaveProfile} className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100 text-xs">
                <span className="text-slate-500">
                  الحساب المتصل:{' '}
                  <strong className="text-[#13202C]">
                    {userEmail || auth.currentUser?.phoneNumber}
                  </strong>
                </span>
                <span className="font-semibold text-[#C86D24]">نوع الصلاحية: {roleText}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5">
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
                    className="w-full text-sm px-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
                  />
                  <p className="mt-1.5 text-[11px] font-semibold text-[#B45309] bg-amber-50 border border-amber-200/80 rounded-md px-2.5 py-1">
                    ملحوظة: يرجى إدخال الاسم رباعي كما هو موضح بالبطاقة
                  </p>
                </div>

                <div>
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5">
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
                    className="w-full text-sm px-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
                  />
                  <p className="mt-1.5 text-[11px] text-slate-500 leading-relaxed">
                    اختياري — في حال عدم وجود شركة يمكنك التسوق وطلب جميع المنتجات بـ{' '}
                    <strong className="text-[#13202C]">
                      الدفع عند الاستلام أو إنستا باي / المحافظ الإلكترونية أو الفيزا
                    </strong>{' '}
                    بدون حد ائتماني.
                  </p>
                </div>
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    <span>العنوان بالتفصيل</span>
                  </label>
                  <button
                    type="button"
                    disabled={capturingGps}
                    onClick={handleCaptureAddressGps}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-[#B45309] border border-amber-200 text-[11px] font-bold transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <LocateFixed className={`w-3.5 h-3.5 ${capturingGps ? 'animate-spin' : ''}`} />
                    <span>{capturingGps ? 'جاري تحديد موقعك...' : 'تحديد موقعي الحالي (GPS)'}</span>
                  </button>
                </div>
                <textarea
                  rows={3}
                  required
                  minLength={5}
                  maxLength={400}
                  value={detailedAddress}
                  onChange={(e) => setDetailedAddress(e.target.value)}
                  placeholder="المحافظة، المدينة/الحي، اسم الشارع، رقم العقار، الدور، رقم الشقة وأقرب علامة مميزة"
                  className="w-full text-sm px-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white resize-none"
                />
                {gpsFeedback && (
                  <p
                    className={`mt-1.5 text-[11px] font-semibold ${
                      gpsFeedback.type === 'success' ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {gpsFeedback.text}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5">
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
                    className="w-full text-sm text-right font-mono-nums px-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
                  />
                </div>

                <div>
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5">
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
                    className="w-full text-sm text-right px-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
                  />
                </div>
              </div>

              {errorMsg && (
                <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3">
                  {errorMsg}
                </p>
              )}

              {successMsg && (
                <div className="flex items-center gap-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg p-3">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{successMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={saving}
                className="w-full py-3 px-6 bg-[#C86D24] text-white text-sm font-bold rounded-xl hover:bg-[#AE5D1D] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {saving ? 'جاري الحفظ...' : 'حفظ بيانات العميل'}
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Sanad Loyalty Points & Colleague Referral Compact Card */}
      {userUid && loyaltySummary && onClaimReferralCode && (
        <LoyaltyRewardsView
          variant="compact"
          userUid={userUid}
          loyaltySummary={loyaltySummary}
          personalReferralCode={personalReferralCode}
          myReferralClaim={myReferralClaim}
          claimingReferral={claimingReferral}
          onClaimReferralCode={onClaimReferralCode}
          onGoToStore={onProfileSaved}
          onGoToAuth={() => undefined}
          onOpenFullView={onOpenLoyaltyPage}
        />
      )}

      {/* Digital Employee Membership Card with Scannable QR Code */}
      {userUid && (
        <DigitalEmployeeCard
          userUid={userUid}
          userProfile={userProfile}
          userDisplayName={userDisplayName}
          employeeVerification={employeeVerification}
        />
      )}

      {/* One-Time Employee Identity Verification Card (Disabled for individual accounts without a company) */}
      {userUid && (hasSavedCompany || employeeVerification || isSupervisor || isSiteOwner) && (
        <EmployeeVerificationCard
          userUid={userUid}
          userProfile={userProfile}
          verification={employeeVerification}
          isSupervisor={isSupervisor}
          isSiteOwner={isSiteOwner}
        />
      )}

      {/* Quick Login, Auto-Login Persistence & Fingerprint Security Card */}
      {userUid && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#13202C] text-[#F59E0B] flex items-center justify-center shrink-0">
              <Fingerprint className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-sm font-bold text-[#13202C]">
                الأمان والدخول التلقائي وبصمة الإصبع
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                تحكم في حفظ الجلسة تلقائياً وتفعيل الدخول السريع ببصمة الإصبع أو الوجه على هذا الجهاز
              </p>
            </div>
          </div>

          {securityFeedback && (
            <p
              className={`text-xs rounded-xl p-3 border leading-relaxed ${
                securityFeedback.type === 'success'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-rose-50 text-rose-700 border-rose-200'
              }`}
            >
              {securityFeedback.text}
            </p>
          )}

          {/* Auto-Login Toggle Row */}
          <div className="flex items-center justify-between gap-4 pt-3 border-t border-slate-100">
            <div>
              <div className="text-xs font-bold text-[#13202C]">حفظ تسجيل الدخول تلقائياً</div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                يبقى حسابك مفتوحاً عند إغلاق المتصفح أو إعادة فتح التطبيق حتى تضغط تسجيل الخروج
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={autoLoginEnabled}
              onClick={() => handleToggleAutoLogin(!autoLoginEnabled)}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                autoLoginEnabled ? 'bg-[#C86D24]' : 'bg-slate-300'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  autoLoginEnabled ? '-translate-x-6' : '-translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Fingerprint Biometric Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100">
            <div>
              <div className="text-xs font-bold text-[#13202C]">
                الدخول ببصمة الإصبع / الوجه (Biometric)
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {isFingerprintActiveForThisAccount
                  ? 'مفعّلة على هذا الجهاز — يمكنك فتح حسابك فورياً بلمسة واحدة.'
                  : biometricSupported
                  ? 'اربط مستشعر البصمة في جهازك لتأكيد هويتك والدخول الفوري.'
                  : 'تعمل على الأجهزة المزودة بمستشعر بصمة (الهواتف الذكية أو أجهزة Touch ID / Windows Hello) عبر رابط HTTPS مباشر.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {isFingerprintActiveForThisAccount ? (
                <>
                  <button
                    type="button"
                    disabled={securityLoading}
                    onClick={handleTestFingerprint}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#13202C] bg-[#F8F9FA] border border-slate-200 hover:border-[#C86D24] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Fingerprint className="w-3.5 h-3.5 text-[#C86D24]" />
                    <span>تجربة البصمة</span>
                  </button>
                  <button
                    type="button"
                    disabled={securityLoading}
                    onClick={handleDisableFingerprint}
                    className="px-3 py-2 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    إلغاء البصمة
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={securityLoading}
                  onClick={handleEnableFingerprint}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#13202C] hover:bg-[#1E3142] rounded-lg disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Fingerprint className="w-4 h-4 text-[#F59E0B]" />
                  <span>{securityLoading ? 'جاري التفعيل...' : 'تفعيل بصمة الإصبع'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Password Reset shortcut for Email/Password accounts */}
          {isPasswordProvider && userEmail && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100">
              <div>
                <div className="text-xs font-bold text-[#13202C]">تغيير أو استرجاع كلمة السر</div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  أرسل رابط إعادة تعيين كلمة السر مباشرة إلى بريدك الإلكتروني المسجل
                </p>
              </div>
              <button
                type="button"
                disabled={securityLoading}
                onClick={handleSendResetFromAccount}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#13202C] bg-[#F8F9FA] border border-slate-200 hover:border-[#C86D24] hover:text-[#C86D24] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>إرسال رابط تغيير كلمة السر</span>
              </button>
            </div>
          )}
          {/* Activity Log Shortcut Row */}
          {onOpenActivityLog && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100">
              <div>
                <div className="text-xs font-bold text-[#13202C]">
                  سجل النشاط وتنبيهات الأمان اللحظية
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  استعرض عمليات تسجيل الدخول الأخيرة، محاولات الدفع، تغييرات الصلاحيات، وإعدادات
                  تنبيه الأجهزة الجديدة
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenActivityLog}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#13202C] hover:bg-[#C86D24] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#F59E0B]" />
                <span>فتح سجل النشاط</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Linked Devices Panel (Remote Sign-Out for Unrecognized Devices) */}
      {userUid && (
        <LinkedDevicesPanel
          userUid={userUid}
          onOpenActivityLog={onOpenActivityLog}
          compact
        />
      )}

      {/* App Appearance & Granular Notification Preferences Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-[#C86D24] flex items-center justify-center shrink-0">
            <Bell className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-[#13202C]">
              إعدادات التطبيق وتخصيص الإشعارات
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              تحكم في المظهر الليلي وأنواع التنبيهات التي تصلك على هاتفك
            </p>
          </div>
        </div>

        {onToggleDarkMode && (
          <div className="flex items-center justify-between gap-4 pt-3 border-t border-slate-100">
            <div className="flex items-center gap-2.5">
              {darkMode ? (
                <Sun className="w-4 h-4 text-[#F59E0B] shrink-0" />
              ) : (
                <Moon className="w-4 h-4 text-[#13202C] shrink-0" />
              )}
              <div>
                <div className="text-xs font-bold text-[#13202C]">
                  الوضع الليلي (Dark Mode)
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  مريح للعين أثناء التسوق المسائي وموفّر لبطارية الهاتف
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              dir="ltr"
              aria-checked={darkMode}
              onClick={() => {
                triggerHaptic('light');
                onToggleDarkMode();
              }}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                darkMode ? 'bg-[#C86D24]' : 'bg-slate-300'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  darkMode ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        )}

        <div className="space-y-3 pt-3 border-t border-slate-100">
          {(
            [
              {
                key: 'orders',
                title: 'تنبيهات حالة الطلبات والتوصيل',
                desc: 'إشعار فوري عند تأكيد الطلب، التجهيز، وخروج المندوب',
              },
              {
                key: 'offers',
                title: 'العروض اليومية والخصومات',
                desc: 'تنبيهات العروض السريعة والتخفيضات الجديدة من متجر سند',
              },
              {
                key: 'restock',
                title: 'تذكيرات إعادة الطلب الذكية',
                desc: 'تنبيهك قبل نفاد السلع الدورية التي حددتها في حسابك',
              },
              ...(FEATURE_FLAGS.sanadGameya
                ? [
                    {
                      key: 'gameya' as NotificationPreferenceKey,
                      title: 'تحديثات سند جمعية',
                      desc: 'إشعارات الموافقة ومواعيد تحويل مبلغ الجمعية',
                    },
                  ]
                : []),
              {
                key: 'abandonedCart',
                title: 'تذكير السلة المتروكة',
                desc: 'تذكير لطيف إذا تركت منتجات في سلتك لأكثر من 24 ساعة',
              },
            ] as { key: NotificationPreferenceKey; title: string; desc: string }[]
          ).map((item) => {
            const enabled = notifPrefs[item.key];
            return (
              <div
                key={item.key}
                className="flex items-center justify-between gap-4 py-1"
              >
                <div>
                  <div className="text-xs font-bold text-[#13202C]">{item.title}</div>
                  <p className="text-[11px] text-slate-500 mt-0.5">{item.desc}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  dir="ltr"
                  aria-checked={enabled}
                  onClick={() => handleToggleNotifPref(item.key)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                    enabled ? 'bg-[#C86D24]' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      enabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Employee Monthly Credit Limit & Installments Statement (Disabled for accounts without a company) */}
      {userUid && (hasSavedCompany || hasAnyCreditActivity) ? (
        <EmployeeCreditStatement
          userUid={userUid}
          companyName={userProfile?.companyName || companyName}
          customerName={userProfile?.fullName || fullName || userDisplayName || ''}
          orders={customerOrders}
          employeeVerification={employeeVerification}
          userProfile={userProfile}
          onGoToTrackOrders={onGoToTrackOrders}
        />
      ) : userUid ? (
        <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-2.5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-sm font-bold text-[#13202C]">
                حساب فردي بدون شركة — متاح الدفع كاش وإنستا باي / المحافظ والفيزا
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                يمكنك التسوق وطلب جميع منتجات المتجر بحرية بـ{' '}
                <strong className="text-[#13202C]">
                  الدفع عند الاستلام (كاش) أو إنستا باي / المحافظ الإلكترونية أو الفيزا
                </strong>{' '}
                دون الحاجة لربط حسابك بشركة. خيارات الدفع الآجل وحد الرصيد الائتماني مخصّصة لموظفي
                الشركات المتعاقدة فقط — ويمكنك تفعيلها لاحقاً بإضافة اسم شركتك أعلاه.
              </p>
            </div>
          </div>
        </section>
      ) : null}

      {/* Privacy Policy & Store-Compliant Account Deletion Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[#C86D24] shrink-0" />
            <div>
              <h2 className="font-display text-sm font-bold text-[#13202C]">
                الخصوصية وإدارة بيانات الحساب
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                اطّلع على سياسة الخصوصية أو تحكم في حذف حسابك وبياناتك الشخصية في أي وقت
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenPrivacy}
            className="px-3.5 py-2 text-xs font-semibold text-[#13202C] bg-[#F8F9FA] border border-slate-200 hover:border-[#C86D24] hover:text-[#C86D24] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            عرض سياسة الخصوصية
          </button>
        </div>

        {userUid && !isSiteOwner && (
          <div className="pt-4 border-t border-slate-100">
            {!confirmDeleteOpen ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-slate-600 leading-relaxed">
                  يمكنك حذف حسابك وبياناتك الشخصية وقائمة المفضلة نهائياً من منصة سند.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setDeleteError(null);
                    setConfirmDeleteOpen(true);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>حذف الحساب والبيانات نهائياً</span>
                </button>
              </div>
            ) : (
              <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 space-y-3">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="text-xs font-bold text-rose-900">
                      تأكيد حذف الحساب نهائياً
                    </div>
                    <p className="text-xs text-rose-800 leading-relaxed">
                      سيؤدي هذا الإجراء إلى حذف ملفك الشخصي وبيانات التواصل وقائمة المفضلة وإلغاء
                      حساب الدخول نهائياً ولا يمكن التراجع عنه. (قد تُحفظ فواتير الطلبات القائمة
                      محاسبياً فقط).
                    </p>
                  </div>
                </div>

                {deleteError && (
                  <p className="text-xs font-semibold text-rose-700 bg-white border border-rose-200 rounded-lg p-2.5">
                    {deleteError}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={deletingAccount}
                    onClick={handleDeleteMyAccount}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-lg disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{deletingAccount ? 'جاري حذف الحساب...' : 'نعم، احذف حسابي نهائياً'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={deletingAccount}
                    onClick={() => {
                      setConfirmDeleteOpen(false);
                      setDeleteError(null);
                    }}
                    className="px-4 py-2 bg-white border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    إلغاء
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
