import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Ban, Eye, Lock, LogIn, ShieldAlert, WifiOff, X } from 'lucide-react';
import { UserProfile } from '../types';
import { ActivePage } from './StoreHeader';

export function GmpQuotaBanner({ exceeded }: { exceeded: boolean }) {
  if (!exceeded) return null;
  return (
    <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
      <span>
        Google Maps Platform quota reached. If you are the app owner, visit{' '}
        <a
          href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
          target="_blank"
          rel="noopener noreferrer"
          className="underline font-semibold text-amber-950 hover:text-amber-800"
        >
          maps developer site
        </a>{' '}
        for instructions to update your account.
      </span>
    </div>
  );
}

export interface AppStatusBannersProps {
  guestBrowsing: boolean;
  userSignedIn: boolean;
  isSiteOwner: boolean;
  activePage: ActivePage;
  pendingSuspensionsCount: number;
  userProfile: UserProfile | null;
  onOpenLoginFromGuest: () => void;
  onOpenSupervisorUsers: () => void;
  onOpenContact: () => void;
}

/**
 * Renders top-level persistent operational notices below the header:
 * 1. Guest browsing prompt
 * 2. Site Owner pending user suspension confirmations
 * 3. Restricted / suspended customer account alert
 */
export function AppStatusBanners({
  guestBrowsing,
  userSignedIn,
  isSiteOwner,
  activePage,
  pendingSuspensionsCount,
  userProfile,
  onOpenLoginFromGuest,
  onOpenSupervisorUsers,
  onOpenContact,
}: AppStatusBannersProps) {
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false
  );

  useEffect(() => {
    const handleOffline = () => setIsOffline(true);
    const handleOnline = () => setIsOffline(false);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  return (
    <>
      {isOffline && (
        <div
          role="status"
          aria-live="polite"
          className="w-full bg-amber-950 text-amber-50 border-b border-amber-800"
        >
          <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-2 flex items-center justify-center gap-2 text-xs font-bold">
            <WifiOff className="w-4 h-4 text-amber-300 shrink-0" />
            <span>
              أنت غير متصل بالإنترنت حالياً — يمكنك تصفح البيانات المحفوظة، وسيتم استكمال الطلبات والتحديثات فور عودة الاتصال.
            </span>
          </div>
        </div>
      )}

      {guestBrowsing && !userSignedIn && (
        <div className="w-full bg-[#13202C] text-white border-b border-white/10">
          <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-2 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <Eye className="w-4 h-4 text-[#F59E0B] shrink-0" />
              <span className="truncate">
                أنت تتصفح متجر سند <strong className="text-[#F59E0B]">كزائر</strong> — سجّل دخولك عند الرغبة في الطلب أو استخدام الخدمات.
              </span>
            </div>
            <button
              type="button"
              onClick={onOpenLoginFromGuest}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>تسجيل الدخول</span>
            </button>
          </div>
        </div>
      )}

      {isSiteOwner && pendingSuspensionsCount > 0 && activePage !== 'supervisor' && (
        <div className="w-full bg-rose-700 text-white border-b border-rose-800">
          <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <ShieldAlert className="w-4 h-4 text-amber-200 shrink-0 animate-pulse" />
              <span className="font-semibold">
                تنبيه للمالك: يوجد{' '}
                <strong className="font-mono-nums underline">{pendingSuspensionsCount}</strong>{' '}
                {pendingSuspensionsCount === 1
                  ? 'حساب مستخدم تم تعليقه بواسطة مشرف بانتظار تأكيدك أو إلغاء التقييد'
                  : 'حسابات مستخدمين تم تعليقها بواسطة مشرفين بانتظار تأكيدك أو إلغاء التقييد'}
              </span>
            </div>
            <button
              type="button"
              onClick={onOpenSupervisorUsers}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white text-rose-800 hover:bg-rose-50 text-[11px] font-extrabold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <span>مراجعة واتخاذ القرار</span>
            </button>
          </div>
        </div>
      )}

      {userSignedIn &&
        !isSiteOwner &&
        (userProfile?.accountStatus === 'suspended' ||
          userProfile?.accountStatus === 'pending_owner_confirmation') && (
          <div className="w-full bg-rose-50 border-b border-rose-300 text-rose-900">
            <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-start sm:items-center gap-2 min-w-0">
                <Ban className="w-4 h-4 text-rose-600 shrink-0 mt-0.5 sm:mt-0" />
                <span>
                  <strong className="font-bold">
                    {userProfile.accountStatus === 'pending_owner_confirmation'
                      ? 'حسابك مقيّد مؤقتاً بانتظار مراجعة صاحب الموقع:'
                      : 'حسابك موقوف حالياً عن إنشاء طلبات جديدة:'}
                  </strong>{' '}
                  {userProfile.suspensionReason ||
                    'يرجى التواصل مع خدمة العملاء لمراجعة حالة الحساب.'}
                </span>
              </div>
              <button
                type="button"
                onClick={onOpenContact}
                className="px-3 py-1 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-[11px] font-bold whitespace-nowrap cursor-pointer"
              >
                تواصل مع الدعم
              </button>
            </div>
          </div>
        )}
    </>
  );
}

export interface GuestLoginPromptModalProps {
  dir: 'rtl' | 'ltr';
  actionLabel: string | null;
  userSignedIn: boolean;
  onDismiss: () => void;
  onOpenLogin: () => void;
}

export function GuestLoginPromptModal({
  dir,
  actionLabel,
  userSignedIn,
  onDismiss,
  onOpenLogin,
}: GuestLoginPromptModalProps) {
  return (
    <AnimatePresence>
      {actionLabel && !userSignedIn && (
        <div
          dir={dir}
          role="dialog"
          aria-modal="true"
          aria-labelledby="guest-login-modal-title"
          className="fixed inset-0 z-[70] flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onDismiss}
            className="fixed inset-0 bg-[#13202C]/60 backdrop-blur-[2px]"
            aria-hidden="true"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-sm bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="px-5 pt-5 pb-4 bg-[#F8F9FA] border-b border-slate-100 text-center space-y-2 relative">
              <button
                type="button"
                onClick={onDismiss}
                aria-label="إغلاق"
                className="absolute top-3 left-3 p-1.5 rounded-lg text-slate-400 hover:text-[#13202C] hover:bg-slate-200/70 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="w-12 h-12 mx-auto rounded-2xl bg-[#13202C] text-[#F59E0B] flex items-center justify-center shadow-xs">
                <Lock className="w-6 h-6" />
              </div>
              <h2
                id="guest-login-modal-title"
                className="font-display text-lg font-extrabold text-[#13202C]"
              >
                يرجى تسجيل الدخول للمتابعة
              </h2>
            </div>
            <div className="p-5 text-center space-y-4">
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                أنت تتصفح متجر سند حالياً <strong className="text-[#13202C]">كزائر</strong>. لإتمام
                عملية{' '}
                <strong className="text-[#C86D24]">«{actionLabel}»</strong>، يرجى تسجيل الدخول إلى
                حسابك أو إنشاء حساب جديد في ثوانٍ.
              </p>
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={onOpenLogin}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-sm font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>تسجيل الدخول / إنشاء حساب</span>
                </button>
                <button
                  type="button"
                  onClick={onDismiss}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-colors cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>متابعة التصفح كزائر</span>
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
