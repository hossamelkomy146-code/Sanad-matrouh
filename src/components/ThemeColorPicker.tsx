import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Palette } from 'lucide-react';
import { useSiteTheme } from '../hooks/useSiteTheme';
import {
  getSiteThemeOption,
  SITE_THEME_OPTIONS,
  SiteThemeColor,
  triggerHaptic,
} from '../utils/appExperience';
import { useLanguage } from '../i18n/LanguageContext';

interface ThemeColorPickerProps {
  variant: 'header' | 'sidebar';
}

export function ThemeColorPicker({ variant }: ThemeColorPickerProps) {
  const { siteTheme, setSiteTheme } = useSiteTheme();
  const { isEn, dir } = useLanguage();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const activeOption = getSiteThemeOption(siteTheme);

  useEffect(() => {
    if (!open) return;
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  function handleSelect(themeId: SiteThemeColor) {
    triggerHaptic('light');
    setSiteTheme(themeId);
    setOpen(false);
  }

  if (variant === 'sidebar') {
    return (
      <div
        dir={dir}
        className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 space-y-2"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#13202C]">
            <Palette className="w-3.5 h-3.5 text-[#C86D24] shrink-0" />
            <span>{isEn ? 'Site Theme Color' : 'ألوان الموقع'}</span>
          </span>
          <span className="text-[11px] font-bold text-[#C86D24]">
            {isEn ? activeOption.labelEn : activeOption.labelAr}
          </span>
        </div>

        <div
          role="radiogroup"
          aria-label={isEn ? 'Choose site color' : 'اختر لون الموقع'}
          className="grid grid-cols-5 gap-1.5"
        >
          {SITE_THEME_OPTIONS.map((opt) => {
            const isSelected = siteTheme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                aria-label={isEn ? opt.labelEn : opt.labelAr}
                onClick={() => handleSelect(opt.id)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-1 rounded-lg border px-1 py-1.5 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 ${
                  isSelected
                    ? 'border-[#C86D24] bg-amber-50/80 shadow-xs'
                    : 'border-slate-200 bg-[#F8F9FA] hover:border-slate-300'
                }`}
              >
                <span
                  className="w-5 h-5 rounded-full flex items-center justify-center shadow-xs ring-1 ring-black/10 transition-transform"
                  style={{ backgroundColor: opt.swatchHex }}
                >
                  {isSelected && <Check className="w-3 h-3 text-white stroke-[3]" />}
                </span>
                <span
                  className={`text-[10px] font-bold leading-none whitespace-nowrap ${
                    isSelected ? 'text-[#9A4E12]' : 'text-slate-600'
                  }`}
                >
                  {isEn ? opt.labelEn : opt.labelAr}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => {
          triggerHaptic('light');
          setOpen((prev) => !prev);
        }}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={isEn ? 'Change site color' : 'تغيير ألوان الموقع'}
        title={
          isEn
            ? `Site color: ${activeOption.labelEn}`
            : `ألوان الموقع (${activeOption.labelAr})`
        }
        className={`relative inline-flex items-center justify-center h-8 w-8 sm:h-9 sm:w-9 text-xs font-bold border rounded-lg transition-colors shrink-0 cursor-pointer ${
          open
            ? 'bg-amber-50 border-[#C86D24] text-[#9A4E12]'
            : 'text-[#13202C] border-slate-200 hover:bg-slate-50 hover:border-[#C86D24]/60'
        }`}
      >
        <Palette className="w-4 h-4 text-[#C86D24] shrink-0" />
        <span
          aria-hidden="true"
          className="absolute bottom-1 end-1 w-2 h-2 rounded-full ring-1 ring-white shadow-2xs"
          style={{ backgroundColor: activeOption.swatchHex }}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            dir={dir}
            role="menu"
            aria-label={isEn ? 'Choose site theme color' : 'اختر لون الموقع'}
            initial={{ opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.96 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className={`fixed lg:absolute top-[3.9rem] lg:top-full lg:mt-2 z-50 w-56 max-w-[calc(100vw-1rem)] rounded-2xl bg-white border border-slate-200 shadow-xl p-2.5 space-y-1.5 ${
              isEn ? 'right-2 lg:right-0' : 'left-2 lg:left-0'
            }`}
          >
            <div className="px-2 py-1 flex items-center justify-between border-b border-slate-100">
              <span className="text-xs font-extrabold text-[#13202C]">
                {isEn ? 'Choose Site Color' : 'اختر لون الموقع'}
              </span>
              <span className="text-[11px] font-semibold text-slate-500">
                {isEn ? activeOption.labelEn : activeOption.labelAr}
              </span>
            </div>

            <div className="space-y-1">
              {SITE_THEME_OPTIONS.map((opt) => {
                const isSelected = siteTheme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={isSelected}
                    onClick={() => handleSelect(opt.id)}
                    className={`w-full min-h-[42px] flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer border ${
                      isSelected
                        ? 'bg-amber-50/90 border-[#C86D24] text-[#9A4E12]'
                        : 'bg-white border-transparent text-[#13202C] hover:bg-slate-50 hover:border-slate-200'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-5 h-5 rounded-full flex items-center justify-center shadow-xs ring-1 ring-black/15 shrink-0"
                        style={{ backgroundColor: opt.swatchHex }}
                      >
                        {isSelected && <Check className="w-3 h-3 text-white stroke-[3]" />}
                      </span>
                      <span className="truncate">
                        {isEn ? opt.labelEn : opt.labelAr}
                      </span>
                    </span>
                    {opt.isDefault && (
                      <span className="text-[10px] font-semibold text-slate-400 shrink-0">
                        {isEn ? 'Default' : 'الأساسي'}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
