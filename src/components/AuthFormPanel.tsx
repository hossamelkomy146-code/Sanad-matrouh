import React, { useEffect, useId, useRef, useState } from 'react';
import {
  ConfirmationResult,
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  RecaptchaVerifier,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Fingerprint,
  KeyRound,
  Lock,
  Mail,
  MessageSquareText,
  Phone,
  Shield,
  User,
} from 'lucide-react';
import { applyAuthPersistence, auth, googleProvider } from '../lib/firebase';
import {
  getAutoLoginEnabled,
  getLastAuthHint,
  getStoredBiometricCredential,
  isBiometricSupported,
  normalizePhoneToE164,
  saveLastAuthHint,
  setAutoLoginEnabled,
  setBiometricSessionUnlocked,
  StoredBiometricCredential,
  verifyFingerprintCredential,
} from '../utils/biometricAuth';
import {
  hasReceivedWelcomeNotification,
  saveWelcomeNotificationRecord,
  showWelcomeAccountNotification,
} from '../utils/mobileNotifications';

export type AuthPanelMode = 'login' | 'register' | 'forgot';
type RecoveryChannel = 'email' | 'phone';

interface AuthFormPanelProps {
  onAuthSuccess?: () => void;
}

function mapFirebaseAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/invalid-email':
      return 'صيغة البريد الإلكتروني غير صحيحة. يرجى التحقق منها.';
    case 'auth/user-not-found':
      return 'لا يوجد حساب مسجل بهذا البريد الإلكتروني. يمكنك إنشاء حساب جديد.';
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'البريد الإلكتروني أو كلمة السر غير صحيحة. يمكنك استخدام «نسيت كلمة السر؟» لاسترجاع حسابك.';
    case 'auth/email-already-in-use':
      return 'هذا البريد الإلكتروني مسجل مسبقاً. يرجى تسجيل الدخول أو استرجاع كلمة السر.';
    case 'auth/weak-password':
      return 'كلمة السر ضعيفة — يجب أن تتكون من 6 أحرف أو أرقام على الأقل.';
    case 'auth/too-many-requests':
      return 'تم إجراء محاولات كثيرة متتالية. يرجى الانتظار قليلاً ثم المحاولة مرة أخرى.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'تم إغلاق نافذة تسجيل الدخول قبل إتمام العملية.';
    case 'auth/popup-blocked':
      return 'المتصفح حظر النافذة المنبثقة. يرجى السماح بالنوافذ المنبثقة والمحاولة مرة أخرى.';
    case 'auth/operation-not-allowed':
      return 'طريقة الدخول هذه غير مفعّلة بعد في إعدادات Firebase Authentication. يرجى تفعيل مزود (Email/Password أو Phone) من لوحة Firebase Console أو استخدام تسجيل الدخول عبر Google.';
    case 'auth/invalid-phone-number':
      return 'رقم الهاتف غير صحيح. يرجى إدخاله بصيغة صحيحة مثل 010xxxxxxxx أو +2010xxxxxxxx.';
    case 'auth/invalid-verification-code':
      return 'كود التحقق غير صحيح. يرجى مراجعة الرسالة النصية وإعادة المحاولة.';
    case 'auth/code-expired':
      return 'انتهت صلاحية كود التحقق. يرجى طلب إرسال رسالة جديدة.';
    case 'auth/missing-phone-number':
      return 'يرجى إدخال رقم الهاتف أولاً.';
    case 'auth/quota-exceeded':
      return 'تم الوصول للحد اليومي لرسائل التحقق SMS. يرجى استخدام الاسترجاع بالبريد الإلكتروني أو المحاولة لاحقاً.';
    case 'auth/captcha-check-failed':
      return 'تعذر التحقق الأمني (reCAPTCHA). يرجى إعادة المحاولة.';
    case 'auth/network-request-failed':
      return 'تعذر الاتصال بالإنترنت. يرجى التحقق من الشبكة والمحاولة مرة أخرى.';
    default:
      return 'تعذر إتمام العملية حالياً. يرجى التحقق من البيانات والمحاولة مرة أخرى.';
  }
}

export function AuthFormPanel({ onAuthSuccess }: AuthFormPanelProps) {
  const hint = getLastAuthHint();
  const [mode, setMode] = useState<AuthPanelMode>('login');
  const [rememberMe, setRememberMe] = useState<boolean>(() => getAutoLoginEnabled());

  // Login / Register fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState(hint.email || '');
  const [phone, setPhone] = useState(hint.phone || '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Biometric state
  const [biometricSupported, setBiometricSupported] = useState(false);
  const [storedBiometric, setStoredBiometric] = useState<StoredBiometricCredential | null>(() =>
    getStoredBiometricCredential()
  );
  const [biometricLoading, setBiometricLoading] = useState(false);

  // Forgot Password / Account Recovery state
  const [recoveryChannel, setRecoveryChannel] = useState<RecoveryChannel>('email');
  const [recoveryEmail, setRecoveryEmail] = useState(hint.email || '');
  const [recoveryPhone, setRecoveryPhone] = useState(hint.phone || '');
  const [otpCode, setOtpCode] = useState('');
  const [smsConfirmation, setSmsConfirmation] = useState<ConfirmationResult | null>(null);
  const recaptchaContainerId = useId().replace(/:/g, '_') + '_recaptcha';
  const recaptchaVerifierRef = useRef<RecaptchaVerifier | null>(null);

  // Shared UI status
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const passwordInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    void isBiometricSupported().then((ok) => {
      if (active) setBiometricSupported(ok);
    });
    setStoredBiometric(getStoredBiometricCredential());
    return () => {
      active = false;
    };
  }, []);

  // Cleanup reCAPTCHA verifier on unmount or channel change
  useEffect(() => {
    return () => {
      if (recaptchaVerifierRef.current) {
        try {
          recaptchaVerifierRef.current.clear();
        } catch {
          // Ignore cleanup errors
        }
        recaptchaVerifierRef.current = null;
      }
    };
  }, [mode, recoveryChannel]);

  function handleToggleRememberMe(checked: boolean) {
    setRememberMe(checked);
    setAutoLoginEnabled(checked);
    void applyAuthPersistence(checked);
  }

  async function handleGoogleSignIn(loginHintEmail?: string) {
    setGoogleLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      setAutoLoginEnabled(rememberMe);
      await applyAuthPersistence(rememberMe);
      const provider = loginHintEmail ? new GoogleAuthProvider() : googleProvider;
      if (loginHintEmail) {
        provider.setCustomParameters({
          login_hint: loginHintEmail,
          prompt: 'select_account',
        });
      }
      const cred = await signInWithPopup(auth, provider);
      setBiometricSessionUnlocked(true);
      const displayName = cred.user.displayName || undefined;
      saveLastAuthHint({
        email: cred.user.email || undefined,
        displayName,
        provider: 'google',
      });
      if (!hasReceivedWelcomeNotification(cred.user.uid) && displayName) {
        const res = await showWelcomeAccountNotification(displayName, {
          requestPermissionIfDefault: true,
        });
        saveWelcomeNotificationRecord({
          uid: cred.user.uid,
          userName: res.cleanName,
          message: res.body,
          sentAtMs: Date.now(),
          read: false,
          toastShown: false,
        });
      }
      onAuthSuccess?.();
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setGoogleLoading(false);
    }
  }

  async function handleFingerprintSignIn() {
    setBiometricLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const result = await verifyFingerprintCredential();
      if (!result.ok || !result.credential) {
        setErrorMsg(result.error || 'تعذر التحقق ببصمة الإصبع.');
        return;
      }

      const cred = result.credential;
      if (cred.email) {
        setEmail(cred.email);
      }

      // If Firebase still has the user signed in, unlock immediately
      if (auth.currentUser && auth.currentUser.uid === cred.uid) {
        setBiometricSessionUnlocked(true);
        onAuthSuccess?.();
        return;
      }

      // If user previously logged out, complete authentication smoothly via their linked provider
      if (cred.provider === 'google') {
        setSuccessMsg('تم التحقق من بصمة الإصبع بنجاح — جاري إكمال الدخول بحسابك...');
        await handleGoogleSignIn(cred.email);
      } else {
        setMode('login');
        setSuccessMsg(
          `تم تأكيد بصمة الإصبع لحساب (${cred.email}). أدخل كلمة السر لإعادة فتح الجلسة بعد تسجيل الخروج.`
        );
        window.setTimeout(() => passwordInputRef.current?.focus(), 60);
      }
    } finally {
      setBiometricLoading(false);
    }
  }

  async function handleEmailLogin(e: React.FormEvent) {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorMsg('يرجى إدخال بريد إلكتروني صحيح.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('يرجى إدخال كلمة السر (6 أحرف على الأقل).');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      setAutoLoginEnabled(rememberMe);
      await applyAuthPersistence(rememberMe);
      const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
      setBiometricSessionUnlocked(true);
      const displayName = cred.user.displayName || undefined;
      saveLastAuthHint({
        email: cred.user.email || cleanEmail,
        displayName,
        provider: 'password',
      });
      if (!hasReceivedWelcomeNotification(cred.user.uid) && displayName) {
        const res = await showWelcomeAccountNotification(displayName, {
          requestPermissionIfDefault: true,
        });
        saveWelcomeNotificationRecord({
          uid: cred.user.uid,
          userName: res.cleanName,
          message: res.body,
          sentAtMs: Date.now(),
          read: false,
          toastShown: false,
        });
      }
      onAuthSuccess?.();
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleEmailRegister(e: React.FormEvent) {
    e.preventDefault();
    const cleanName = fullName.trim();
    const cleanEmail = email.trim();
    const cleanPhone = phone.trim();

    if (cleanName.length < 2) {
      setErrorMsg('يرجى إدخال الاسم الكامل (حرفان على الأقل).');
      return;
    }
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorMsg('يرجى إدخال بريد إلكتروني صحيح.');
      return;
    }
    if (cleanPhone.length < 8) {
      setErrorMsg('يرجى إدخال رقم هاتف صحيح ليُستخدم في التواصل واسترجاع الحساب عند الحاجة.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('يجب أن تتكون كلمة السر من 6 أحرف أو أرقام على الأقل.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('كلمتا السر غير متطابقتين. يرجى التأكد والمحاولة مرة أخرى.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      setAutoLoginEnabled(rememberMe);
      await applyAuthPersistence(rememberMe);
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      await updateProfile(cred.user, { displayName: cleanName });
      try {
        await sendEmailVerification(cred.user);
      } catch {
        // Verification email can also be resent from account screen
      }
      setBiometricSessionUnlocked(true);
      saveLastAuthHint({
        email: cleanEmail,
        phone: cleanPhone,
        displayName: cleanName,
        provider: 'password',
      });
      // Immediately send mobile welcome notification upon creating a new account
      const welcomeRes = await showWelcomeAccountNotification(cleanName, {
        requestPermissionIfDefault: true,
      });
      saveWelcomeNotificationRecord({
        uid: cred.user.uid,
        userName: welcomeRes.cleanName,
        message: welcomeRes.body,
        sentAtMs: Date.now(),
        read: false,
        toastShown: false,
      });
      onAuthSuccess?.();
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleSendPasswordResetEmail(e: React.FormEvent) {
    e.preventDefault();
    const targetEmail = recoveryEmail.trim();
    if (!targetEmail || !targetEmail.includes('@')) {
      setErrorMsg('يرجى إدخال البريد الإلكتروني المسجل بحسابك.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await sendPasswordResetEmail(auth, targetEmail);
      saveLastAuthHint({ email: targetEmail });
      setSuccessMsg(
        `تم إرسال رابط استرجاع الحساب وإعادة تعيين كلمة السر إلى (${targetEmail}). يرجى مراجعة البريد الوارد أو الرسائل غير المرغوب فيها (Spam).`
      );
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleSendSmsRecoveryCode(e: React.FormEvent) {
    e.preventDefault();
    const e164 = normalizePhoneToE164(recoveryPhone);
    if (!e164 || e164.length < 10) {
      setErrorMsg('يرجى إدخال رقم الهاتف المسجل سابقاً بشكل صحيح (مثال: 01012345678).');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      setAutoLoginEnabled(rememberMe);
      await applyAuthPersistence(rememberMe);

      if (recaptchaVerifierRef.current) {
        try {
          recaptchaVerifierRef.current.clear();
        } catch {
          // Ignore reset error
        }
        recaptchaVerifierRef.current = null;
      }

      const verifier = new RecaptchaVerifier(auth, recaptchaContainerId, {
        size: 'invisible',
      });
      recaptchaVerifierRef.current = verifier;

      const confirmation = await signInWithPhoneNumber(auth, e164, verifier);
      setSmsConfirmation(confirmation);
      saveLastAuthHint({ phone: recoveryPhone.trim() });
      setSuccessMsg(
        `تم إرسال رسالة نصية (SMS) تحتوي على كود التحقق إلى الرقم ${e164}. أدخل الكود أدناه لاسترجاع الدخول.`
      );
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
      if (recaptchaVerifierRef.current) {
        try {
          recaptchaVerifierRef.current.clear();
        } catch {
          // Ignore reset error
        }
        recaptchaVerifierRef.current = null;
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleConfirmSmsOtp(e: React.FormEvent) {
    e.preventDefault();
    if (!smsConfirmation) return;
    const cleanOtp = otpCode.trim().replace(/\D/g, '');
    if (cleanOtp.length < 6) {
      setErrorMsg('يرجى إدخال كود التحقق المكوّن من 6 أرقام.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const cred = await smsConfirmation.confirm(cleanOtp);
      setBiometricSessionUnlocked(true);
      saveLastAuthHint({
        phone: cred.user.phoneNumber || recoveryPhone.trim(),
        provider: 'phone',
      });
      onAuthSuccess?.();
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  }

  function openForgotMode() {
    setErrorMsg(null);
    setSuccessMsg(null);
    setSmsConfirmation(null);
    setOtpCode('');
    if (email.trim() && !recoveryEmail) {
      setRecoveryEmail(email.trim());
    }
    setMode('forgot');
  }

  return (
    <div className="space-y-4 text-right">
      {/* Mode Switcher: Login vs Register */}
      {mode !== 'forgot' ? (
        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setErrorMsg(null);
              setSuccessMsg(null);
            }}
            className={`py-2.5 px-3 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
              mode === 'login'
                ? 'bg-white text-[#13202C] shadow-xs'
                : 'text-slate-600 hover:text-[#13202C]'
            }`}
          >
            تسجيل الدخول
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setErrorMsg(null);
              setSuccessMsg(null);
            }}
            className={`py-2.5 px-3 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
              mode === 'register'
                ? 'bg-white text-[#13202C] shadow-xs'
                : 'text-slate-600 hover:text-[#13202C]'
            }`}
          >
            إنشاء حساب جديد
          </button>
        </div>
      ) : (
        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#C86D24]" />
            <h2 className="font-display text-sm font-bold text-[#13202C]">
              استرجاع الحساب وكلمة السر
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setErrorMsg(null);
              setSuccessMsg(null);
              setSmsConfirmation(null);
            }}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#C86D24] hover:underline cursor-pointer"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>العودة للدخول</span>
          </button>
        </div>
      )}

      {/* Feedback banners */}
      {errorMsg && (
        <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3 leading-relaxed">
          {errorMsg}
        </p>
      )}
      {successMsg && (
        <div className="flex items-start gap-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl p-3 leading-relaxed">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* QUICK FINGERPRINT LOGIN BUTTON (when enrolled on this device) */}
      {mode === 'login' && storedBiometric && (
        <div className="bg-[#F8F9FA] border border-slate-200 rounded-xl p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-bold text-[#13202C]">الدخول السريع ببصمة الإصبع</span>
            <span className="text-[11px] text-slate-500 truncate max-w-[180px]" dir="ltr">
              {storedBiometric.email}
            </span>
          </div>
          <button
            type="button"
            disabled={biometricLoading || googleLoading || loading}
            onClick={handleFingerprintSignIn}
            className="w-full inline-flex items-center justify-center gap-2.5 py-3 px-4 bg-[#13202C] hover:bg-[#1E3142] text-white text-sm font-bold rounded-xl disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Fingerprint className="w-5 h-5 text-[#F59E0B] shrink-0" />
            <span>
              {biometricLoading ? 'جاري التحقق من البصمة...' : 'الدخول ببصمة الإصبع الآن'}
            </span>
          </button>
        </div>
      )}

      {/* LOGIN FORM */}
      {mode === 'login' && (
        <form onSubmit={handleEmailLogin} className="space-y-3.5">
          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1">
              <Mail className="w-3.5 h-3.5 text-slate-400" />
              <span>البريد الإلكتروني</span>
            </label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
              dir="ltr"
              className="w-full text-sm text-right px-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Lock className="w-3.5 h-3.5 text-slate-400" />
                <span>كلمة السر</span>
              </label>
              <button
                type="button"
                onClick={openForgotMode}
                className="text-xs font-semibold text-[#C86D24] hover:underline cursor-pointer"
              >
                نسيت كلمة السر؟
              </button>
            </div>
            <div className="relative">
              <input
                ref={passwordInputRef}
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                dir="ltr"
                className="w-full text-sm text-right pl-10 pr-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'إخفاء كلمة السر' : 'إظهار كلمة السر'}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Remember Me / Auto-Login Toggle */}
          <label className="flex items-center justify-between gap-2 py-1 text-xs text-slate-700 cursor-pointer select-none">
            <span className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => handleToggleRememberMe(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-[#C86D24] focus:ring-[#C86D24] cursor-pointer"
              />
              <span className="font-semibold text-[#13202C]">حفظ تسجيل الدخول تلقائياً</span>
            </span>
            <span className="text-[11px] text-slate-500">يبقى حسابك مفتوحاً على هذا الجهاز</span>
          </label>

          <button
            type="submit"
            disabled={loading || googleLoading}
            className="w-full py-3 px-5 bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-sm font-bold rounded-xl disabled:opacity-50 transition-colors cursor-pointer shadow-xs"
          >
            {loading ? 'جاري تسجيل الدخول...' : 'تسجيل الدخول'}
          </button>

          <div className="relative flex items-center py-1">
            <div className="flex-1 border-t border-slate-200" />
            <span className="px-3 text-[11px] font-semibold text-slate-400">أو المتابعة السريعة</span>
            <div className="flex-1 border-t border-slate-200" />
          </div>

          <button
            type="button"
            disabled={googleLoading || loading}
            onClick={() => handleGoogleSignIn()}
            className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3 bg-[#13202C] text-white text-sm font-bold rounded-xl hover:bg-[#1E3142] disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Shield className="w-4 h-4 text-[#F59E0B] shrink-0" />
            <span>
              {googleLoading ? 'جاري تسجيل الدخول...' : 'تسجيل الدخول باستخدام Google'}
            </span>
          </button>

          {!storedBiometric && biometricSupported && (
            <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500 pt-1">
              <Fingerprint className="w-3.5 h-3.5 text-[#C86D24] shrink-0" />
              <span>يمكنك تفعيل الدخول ببصمة الإصبع من إعدادات حسابك فور تسجيل الدخول.</span>
            </div>
          )}
        </form>
      )}

      {/* REGISTER FORM */}
      {mode === 'register' && (
        <form onSubmit={handleEmailRegister} className="space-y-3.5">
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
              className="w-full text-sm px-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
            />
            <p className="mt-1.5 text-[11px] font-semibold text-[#B45309] bg-amber-50 border border-amber-200/80 rounded-md px-2.5 py-1">
              ملحوظة: يرجى إدخال الاسم رباعي كما هو موضح بالبطاقة
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1">
                <Mail className="w-3.5 h-3.5 text-slate-400" />
                <span>البريد الإلكتروني</span>
              </label>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                dir="ltr"
                className="w-full text-sm text-right px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
              />
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1">
                <Phone className="w-3.5 h-3.5 text-slate-400" />
                <span>رقم الهاتف (للتواصل والاسترجاع)</span>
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
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1">
                <Lock className="w-3.5 h-3.5 text-slate-400" />
                <span>كلمة السر</span>
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="6 أحرف على الأقل"
                  dir="ltr"
                  className="w-full text-sm text-right pl-9 pr-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'إخفاء كلمة السر' : 'إظهار كلمة السر'}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1">
                <Lock className="w-3.5 h-3.5 text-slate-400" />
                <span>تأكيد كلمة السر</span>
              </label>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="أعد كتابة كلمة السر"
                dir="ltr"
                className="w-full text-sm text-right px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <label className="inline-flex items-center gap-2 text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => handleToggleRememberMe(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-[#C86D24] focus:ring-[#C86D24] cursor-pointer"
              />
              <span className="font-semibold text-[#13202C]">حفظ تسجيل الدخول تلقائياً</span>
            </label>

            <button
              type="button"
              onClick={openForgotMode}
              className="font-semibold text-[#C86D24] hover:underline cursor-pointer"
            >
              لديك حساب ونسيت كلمة السر؟
            </button>
          </div>

          <button
            type="submit"
            disabled={loading || googleLoading}
            className="w-full py-3 px-5 bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-sm font-bold rounded-xl disabled:opacity-50 transition-colors cursor-pointer shadow-xs"
          >
            {loading ? 'جاري إنشاء الحساب...' : 'إنشاء الحساب والبدء الآن'}
          </button>

          <button
            type="button"
            disabled={googleLoading || loading}
            onClick={() => handleGoogleSignIn()}
            className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-2.5 bg-[#13202C] text-white text-xs font-bold rounded-xl hover:bg-[#1E3142] disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Shield className="w-4 h-4 text-[#F59E0B] shrink-0" />
            <span>
              {googleLoading ? 'جاري التسجيل...' : 'أو التسجيل السريع بحساب Google'}
            </span>
          </button>
        </form>
      )}

      {/* FORGOT PASSWORD & ACCOUNT RECOVERY (EMAIL OR SMS TO PREVIOUSLY ENTERED PHONE) */}
      {mode === 'forgot' && (
        <div className="space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">
            اختر وسيلة استرجاع حسابك: إرسال رابط إعادة تعيين كلمة السر على البريد الإلكتروني، أو
            إرسال رسالة نصية (SMS) بكود تحقق على رقم الهاتف المدخل سابقاً.
          </p>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setRecoveryChannel('email');
                setErrorMsg(null);
                setSuccessMsg(null);
              }}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                recoveryChannel === 'email'
                  ? 'bg-[#13202C] text-white border-[#13202C]'
                  : 'bg-[#F8F9FA] text-slate-700 border-slate-200 hover:bg-white'
              }`}
            >
              <Mail className="w-4 h-4 shrink-0" />
              <span>بالبريد الإلكتروني</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setRecoveryChannel('phone');
                setErrorMsg(null);
                setSuccessMsg(null);
              }}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                recoveryChannel === 'phone'
                  ? 'bg-[#13202C] text-white border-[#13202C]'
                  : 'bg-[#F8F9FA] text-slate-700 border-slate-200 hover:bg-white'
              }`}
            >
              <MessageSquareText className="w-4 h-4 shrink-0" />
              <span>برسالة SMS للهاتف</span>
            </button>
          </div>

          {recoveryChannel === 'email' ? (
            <form onSubmit={handleSendPasswordResetEmail} className="space-y-3.5">
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1">
                  <Mail className="w-3.5 h-3.5 text-slate-400" />
                  <span>البريد الإلكتروني المسجل بحسابك</span>
                </label>
                <input
                  type="email"
                  required
                  value={recoveryEmail}
                  onChange={(e) => setRecoveryEmail(e.target.value)}
                  placeholder="name@company.com"
                  dir="ltr"
                  className="w-full text-sm text-right px-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 px-5 bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-sm font-bold rounded-xl disabled:opacity-50 transition-colors cursor-pointer"
              >
                {loading ? 'جاري الإرسال...' : 'إرسال رابط استرجاع كلمة السر بالإيميل'}
              </button>
            </form>
          ) : !smsConfirmation ? (
            <form onSubmit={handleSendSmsRecoveryCode} className="space-y-3.5">
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  <span>رقم الهاتف المدخل سابقاً</span>
                </label>
                <input
                  type="tel"
                  required
                  value={recoveryPhone}
                  onChange={(e) => setRecoveryPhone(e.target.value)}
                  placeholder="01000000000"
                  dir="ltr"
                  className="w-full text-sm text-right font-mono-nums px-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  {hint.phone
                    ? 'تم تعبئة رقم هاتفك المسجل مسبقاً تلقائياً — يمكنك تعديله أو إرسال الرسالة مباشرة.'
                    : 'أدخل رقم موبايلك المصري (مثال 010xxxxxxxx) أو مع كود الدولة لإرسال رسالة التحقق.'}
                </p>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 px-5 bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-sm font-bold rounded-xl disabled:opacity-50 transition-colors cursor-pointer"
              >
                {loading ? 'جاري إرسال الرسالة...' : 'إرسال رسالة كود التحقق (SMS)'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleConfirmSmsOtp} className="space-y-3.5">
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1">
                  <KeyRound className="w-3.5 h-3.5 text-slate-400" />
                  <span>أدخل كود التحقق المرسل في رسالة SMS</span>
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="123456"
                  dir="ltr"
                  className="w-full text-center tracking-[0.4em] text-lg font-mono-nums font-bold px-3.5 py-3 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
                />
              </div>

              <button
                type="submit"
                disabled={loading || otpCode.length < 6}
                className="w-full py-3 px-5 bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-sm font-bold rounded-xl disabled:opacity-50 transition-colors cursor-pointer"
              >
                {loading ? 'جاري التحقق...' : 'تأكيد الكود واسترجاع الحساب'}
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  setSmsConfirmation(null);
                  setOtpCode('');
                  setErrorMsg(null);
                }}
                className="w-full py-2 text-xs font-semibold text-slate-500 hover:text-[#13202C] cursor-pointer"
              >
                تعديل رقم الهاتف أو إعادة إرسال الرسالة
              </button>
            </form>
          )}

          {/* Invisible reCAPTCHA mount container for Firebase Phone Auth */}
          <div id={recaptchaContainerId} />
        </div>
      )}
    </div>
  );
}
