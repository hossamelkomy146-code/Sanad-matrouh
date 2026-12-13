import { Globe } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { triggerHaptic } from '../utils/appExperience';

interface LanguageToggleButtonProps {
  variant?: 'header' | 'pill' | 'sidebar';
  className?: string;
}

export function LanguageToggleButton({
  variant = 'header',
  className = '',
}: LanguageToggleButtonProps) {
  const { isEn, toggleLang } = useLanguage();

  const handleClick = () => {
    triggerHaptic('light');
    toggleLang();
  };

  if (variant === 'sidebar') {
    return (
      <button
        type="button"
        data-no-translate="true"
        onClick={handleClick}
        aria-label={isEn ? 'Switch language to Arabic' : 'تغيير اللغة إلى الإنجليزية'}
        title={isEn ? 'التبديل إلى اللغة العربية' : 'Switch to English'}
        className={`w-full inline-flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-amber-50/70 hover:border-[#C86D24] text-xs font-bold text-[#13202C] transition-colors cursor-pointer ${className}`}
      >
        <span className="inline-flex items-center gap-2">
          <Globe className="w-4 h-4 text-[#C86D24] shrink-0" />
          <span>{isEn ? 'اللغة: العربية' : 'Language: English'}</span>
        </span>
        <span className="px-2 py-0.5 rounded-md bg-[#13202C] text-[#F59E0B] font-mono-nums text-[11px] font-extrabold">
          {isEn ? 'عربي' : 'EN'}
        </span>
      </button>
    );
  }

  if (variant === 'pill') {
    return (
      <button
        type="button"
        data-no-translate="true"
        onClick={handleClick}
        aria-label={isEn ? 'Switch language to Arabic' : 'تغيير اللغة إلى الإنجليزية'}
        title={isEn ? 'التبديل إلى اللغة العربية' : 'Switch to English'}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-amber-50 border border-slate-200 hover:border-[#C86D24] text-xs font-bold text-[#13202C] hover:text-[#C86D24] shadow-2xs transition-colors cursor-pointer whitespace-nowrap ${className}`}
      >
        <Globe className="w-4 h-4 text-[#C86D24] shrink-0" />
        <span>{isEn ? 'العربية' : 'EN'}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      data-no-translate="true"
      onClick={handleClick}
      aria-label={isEn ? 'Switch language to Arabic' : 'تغيير اللغة إلى الإنجليزية'}
      title={isEn ? 'التبديل إلى اللغة العربية' : 'Switch to English'}
      className={`inline-flex items-center justify-center gap-0.5 sm:gap-1 h-8 sm:h-9 px-1.5 sm:px-2 text-xs font-extrabold text-[#13202C] border border-slate-200 rounded-lg hover:bg-slate-50 hover:border-[#C86D24]/60 transition-colors shrink-0 cursor-pointer whitespace-nowrap ${className}`}
    >
      <Globe className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#C86D24] shrink-0" />
      <span className="font-mono-nums text-[10px] sm:text-[11px] leading-none">
        {isEn ? 'عربي' : 'EN'}
      </span>
    </button>
  );
}
