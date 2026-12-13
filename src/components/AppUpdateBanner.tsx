import { useEffect, useState } from 'react';
import { RefreshCw, Sparkles, X } from 'lucide-react';
import { triggerHaptic } from '../utils/appExperience';

export function AppUpdateBanner() {
  const [visible, setVisible] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return Boolean(window.__sanadSwUpdateReady);
  });
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    const handleUpdateReady = () => {
      setVisible(true);
    };
    window.addEventListener('sanad-sw-update-available', handleUpdateReady);
    return () => {
      window.removeEventListener('sanad-sw-update-available', handleUpdateReady);
    };
  }, []);

  if (!visible) return null;

  function handleUpdateNow() {
    triggerHaptic('success');
    setUpdating(true);
    const applyFn = window.__sanadApplySwUpdate;
    if (typeof applyFn === 'function') {
      void applyFn();
    } else {
      window.location.reload();
    }
  }

  return (
    <div
      dir="rtl"
      role="status"
      aria-live="polite"
      className="fixed top-[72px] inset-x-3 sm:inset-x-auto sm:left-6 z-40 sm:w-96 bg-[#13202C] text-white border border-[#C86D24]/60 rounded-2xl shadow-xl p-3.5 flex items-center justify-between gap-3"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-9 h-9 rounded-xl bg-[#C86D24]/20 border border-[#C86D24]/40 text-amber-300 flex items-center justify-center shrink-0">
          <Sparkles className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <div className="text-xs font-bold text-white">
            يتوفر تحديث جديد لتطبيق سند
          </div>
          <p className="text-[11px] text-slate-300 truncate mt-0.5">
            اضغط للتحديث الفوري والحصول على أحدث المزايا والعروض
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          disabled={updating}
          onClick={handleUpdateNow}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-bold transition-colors disabled:opacity-60 whitespace-nowrap cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${updating ? 'animate-spin' : ''}`} />
          <span>{updating ? 'جاري...' : 'تحديث الآن'}</span>
        </button>
        <button
          type="button"
          onClick={() => setVisible(false)}
          aria-label="تأجيل التحديث"
          className="p-1.5 text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
