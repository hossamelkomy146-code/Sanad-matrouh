import { useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { SANAD_LOGO_URL } from '../data/catalogData';
import { useLanguage } from '../i18n/LanguageContext';

const WELCOME_FAMILY_BANNER_IMAGE = '/assets/aistudio/image_20261124_230417_1_d8db2da0.jpg';

interface WelcomeFamilyBannerModalProps {
  open: boolean;
  onClose: () => void;
}

export function WelcomeFamilyBannerModal({ open, onClose }: WelcomeFamilyBannerModalProps) {
  const { isEn, dir } = useLanguage();
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          dir={dir}
          role="dialog"
          aria-modal="true"
          aria-label={
            isEn
              ? 'Sanad — Always Here for You and Your Family'
              : 'سند دايماً سند ليك ولأسرتك — أول بوابة خدمية إلكترونية متكاملة'
          }
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.28, ease: 'easeOut' }}
          onClick={onClose}
          className="fixed inset-0 z-[70] bg-[#0B1622]/72 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6"
        >
          <motion.div
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.9, y: 26 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 16 }}
            transition={{ type: 'spring', stiffness: 260, damping: 24, mass: 0.9 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[540px] rounded-[26px] overflow-hidden bg-[#0D1A2B] border border-amber-200/25 shadow-[0_28px_80px_rgba(6,14,24,0.65)]"
          >
            {/* Subtle Animated Golden Light Sweep Across Top Edge */}
            {!prefersReducedMotion && (
              <motion.div
                aria-hidden="true"
                initial={{ x: '-120%' }}
                animate={{ x: '220%' }}
                transition={{ duration: 3.4, repeat: Infinity, repeatDelay: 3.8, ease: 'easeInOut' }}
                className="pointer-events-none absolute inset-y-0 w-1/3 z-20 bg-gradient-to-r from-transparent via-amber-200/14 to-transparent -skew-x-12"
              />
            )}

            {/* Top Floating Header: Brand Mark + Prominent Close Button */}
            <div className="absolute top-3.5 inset-x-3.5 z-30 flex items-center justify-between gap-2">
              <motion.div
                initial={prefersReducedMotion ? undefined : { opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.12, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                className="h-10 px-3 py-1.5 rounded-xl bg-white/95 sanad-light-surface border border-white/60 shadow-md flex items-center justify-center"
              >
                <img
                  src={SANAD_LOGO_URL}
                  alt="سند"
                  referrerPolicy="no-referrer"
                  className="h-full w-auto object-contain"
                />
              </motion.div>

              <motion.button
                type="button"
                onClick={onClose}
                whileHover={prefersReducedMotion ? undefined : { scale: 1.07 }}
                whileTap={prefersReducedMotion ? undefined : { scale: 0.94 }}
                aria-label={isEn ? 'Close welcome banner' : 'إغلاق البنر الترحيبي'}
                className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#13202C]/80 hover:bg-[#13202C] text-white border border-white/30 shadow-lg backdrop-blur-md transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </motion.button>
            </div>

            {/* Animated Family Photograph Stage (Ken Burns Cinematic Motion) */}
            <div className="relative aspect-[4/3] sm:aspect-[16/11] w-full overflow-hidden bg-[#13202C]">
              <motion.img
                src={WELCOME_FAMILY_BANNER_IMAGE}
                alt={isEn ? 'Sanad — Always by your family’s side' : 'سند دايماً سند ليك ولأسرتك'}
                referrerPolicy="no-referrer"
                initial={prefersReducedMotion ? { scale: 1 } : { scale: 1.09, x: 0 }}
                animate={
                  prefersReducedMotion
                    ? { scale: 1 }
                    : {
                        scale: [1.02, 1.08, 1.03],
                        x: [0, -8, 6, 0],
                      }
                }
                transition={
                  prefersReducedMotion
                    ? { duration: 0.3 }
                    : {
                        duration: 14,
                        repeat: Infinity,
                        repeatType: 'mirror',
                        ease: 'easeInOut',
                      }
                }
                className="w-full h-full object-cover object-[center_22%] select-none"
              />

              {/* Warm Vignette & Bottom Readability Scrim (keeps faces crisp and luminous) */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0D1A2B] via-[#0D1A2B]/30 to-[#0D1A2B]/20"
              />
            </div>

            {/* Editorial Copy & Smooth Call-to-Action Footer */}
            <div className="relative z-10 px-6 pt-3 pb-6 sm:px-7 sm:pb-7 text-center bg-gradient-to-b from-[#0D1A2B] to-[#132436] space-y-4">
              <div className="space-y-2.5">
                <motion.h2
                  initial={prefersReducedMotion ? undefined : { opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.18, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                  className="font-display text-xl sm:text-2xl font-extrabold text-white leading-snug tracking-tight"
                >
                  {isEn ? 'Sanad — Always Here for You & Your Family' : 'سند دايماً سند ليك ولأسرتك'}
                </motion.h2>

                {/* Animated Copper-Gold Accent Rule */}
                <motion.div
                  aria-hidden="true"
                  initial={prefersReducedMotion ? undefined : { scaleX: 0, opacity: 0 }}
                  animate={{ scaleX: 1, opacity: 1 }}
                  transition={{ delay: 0.3, duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                  className="mx-auto h-0.5 w-28 rounded-full bg-gradient-to-r from-transparent via-[#E09145] to-transparent"
                />

                <motion.p
                  initial={prefersReducedMotion ? undefined : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.34, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                  className="text-sm sm:text-base font-bold text-amber-200/95 leading-relaxed"
                >
                  {isEn
                    ? 'The First Integrated Digital Services Portal'
                    : 'أول بوابة خدمية إلكترونية متكاملة'}
                </motion.p>
              </div>

              <motion.div
                initial={prefersReducedMotion ? undefined : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.44, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                className="pt-1"
              >
                <button
                  type="button"
                  onClick={onClose}
                  className="group w-full sm:w-auto min-w-[210px] inline-flex items-center justify-center gap-2 px-7 py-3 rounded-xl bg-gradient-to-l from-[#C86D24] to-[#DC7F33] hover:from-[#B55E1B] hover:to-[#C86D24] text-white text-sm font-extrabold shadow-lg shadow-amber-950/35 transition-all active:scale-[0.98] cursor-pointer"
                >
                  <span>{isEn ? 'Start Browsing Now' : 'ابدأ التصفح الآن'}</span>
                  {isEn ? (
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                  ) : (
                    <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-0.5" />
                  )}
                </button>
              </motion.div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
