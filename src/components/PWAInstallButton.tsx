import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Share,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'sidebar';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'header' }) => {
  const { isInstallable, isInstalled, isIOS, isInIframe, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Never show when already running in standalone installed mode
  if (isInstalled) {
    return null;
  }

  // In header, keep navbar clean: show when browser triggers native prompt or on iOS Safari
  if (variant === 'header' && !isInstallable && !isIOS) {
    return null;
  }

  const directAppUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/` : '/';

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowGuideModal(true);
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(directAppUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // Ignore clipboard restrictions
    }
  };

  return (
    <>
      {variant === 'header' ? (
        <button
          type="button"
          onClick={handleClick}
          aria-label="تثبيت تطبيق سند على الهاتف"
          title="تثبيت تطبيق سند على الهاتف"
          className="inline-flex items-center justify-center h-8 w-8 sm:h-9 sm:w-9 text-xs font-semibold text-white bg-[#C86D24] rounded-lg hover:bg-[#AE5D1D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4 shrink-0" />
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-3 bg-[#13202C] text-white text-xs font-semibold rounded-lg hover:bg-[#1E3142] transition-colors cursor-pointer"
        >
          <Smartphone className="w-4 h-4 text-[#F59E0B] shrink-0" />
          <span>{isInstallable ? 'تثبيت تطبيق سند الآن' : 'تثبيت تطبيق سند على الهاتف'}</span>
        </button>
      )}

      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#13202C]/60 backdrop-blur-[2px] p-4"
          onClick={() => setShowGuideModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="خطوات تثبيت تطبيق سند"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 p-6 shadow-2xl text-right space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-11 h-11 rounded-xl bg-white border border-slate-200 shadow-sm overflow-hidden flex items-center justify-center shrink-0">
                  <img
                    src="/pwa-192x192-v2.png"
                    alt="أيقونة تطبيق سند"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-[#13202C]">
                    تثبيت تطبيق سند على الهاتف
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    وصول سريع بضغطة واحدة وبملء الشاشة
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                aria-label="إغلاق"
                className="p-1 text-slate-400 hover:text-[#13202C] rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isInIframe ? (
              <div className="space-y-3">
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-xs text-amber-950 leading-relaxed">
                  المتصفح يمنع تثبيت التطبيق من داخل نافذة المعاينة المدمجة. افتح الموقع في صفحة
                  متصفح مستقلة أولاً ثم اضغط <strong>«تثبيت التطبيق»</strong> ليتم التحميل فوراً.
                </div>

                <a
                  href={directAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#C86D24] text-white text-xs font-bold hover:bg-[#AE5D1D] transition-colors"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>فتح الموقع في نافذة مستقلة للتثبيت</span>
                </a>

                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#F8F9FA] border border-slate-200 text-[#13202C] text-xs font-semibold hover:border-[#C86D24] transition-colors cursor-pointer"
                >
                  {copiedLink ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-600" />
                      <span className="text-emerald-700">تم نسخ رابط التطبيق</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 text-slate-500" />
                      <span>نسخ رابط التطبيق لفتحه على الموبايل</span>
                    </>
                  )}
                </button>
              </div>
            ) : isIOS ? (
              <ol className="space-y-2.5 text-xs text-slate-700 leading-relaxed bg-[#F8F9FA] border border-slate-200 rounded-xl p-4">
                <li className="flex items-start gap-2">
                  <span className="font-mono-nums font-bold text-[#C86D24]">1.</span>
                  <span>
                    اضغط على أيقونة{' '}
                    <strong className="inline-flex items-center gap-0.5 text-[#13202C]">
                      المشاركة <Share className="w-3 h-3 inline" />
                    </strong>{' '}
                    في شريط متصفح Safari بالأسفل.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono-nums font-bold text-[#C86D24]">2.</span>
                  <span>
                    مرّر للأسفل واختر{' '}
                    <strong className="text-[#13202C]">«إضافة إلى الشاشة الرئيسية»</strong> (Add to
                    Home Screen).
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono-nums font-bold text-[#C86D24]">3.</span>
                  <span>
                    اضغط <strong className="text-[#13202C]">«إضافة»</strong> وستظهر أيقونة سند على
                    شاشة هاتفك فوراً.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-xs text-slate-700 leading-relaxed bg-[#F8F9FA] border border-slate-200 rounded-xl p-4">
                <li className="flex items-start gap-2">
                  <span className="font-mono-nums font-bold text-[#C86D24]">1.</span>
                  <span>
                    افتح قائمة المتصفح (النقاط الثلاث <strong className="text-[#13202C]">⋮</strong> في
                    أعلى Chrome أو Edge).
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono-nums font-bold text-[#C86D24]">2.</span>
                  <span>
                    اختر <strong className="text-[#13202C]">«تثبيت التطبيق»</strong> أو{' '}
                    <strong className="text-[#13202C]">«الإضافة إلى الشاشة الرئيسية»</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono-nums font-bold text-[#C86D24]">3.</span>
                  <span>
                    أكد التثبيت لتظهر أيقونة <strong className="text-[#13202C]">سند</strong> بين
                    تطبيقات هاتفك.
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="w-full py-2.5 rounded-lg bg-[#13202C] text-white text-xs font-semibold hover:bg-[#1E3142] transition-colors cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 md:bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-[#13202C] border border-amber-400/50 px-3.5 py-2 text-xs font-semibold text-white shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
      <span>أنت تتصفح بدون إنترنت — يتم عرض البيانات المحفوظة</span>
    </div>
  );
};
