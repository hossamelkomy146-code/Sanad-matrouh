import { useEffect } from 'react';
import { motion } from 'motion/react';
import { SANAD_LOGO_URL } from '../data/catalogData';

interface SplashIntroProps {
  onComplete: () => void;
}

export function SplashIntro({ onComplete }: SplashIntroProps) {
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const timer = window.setTimeout(() => {
      onComplete();
    }, 3600);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.clearTimeout(timer);
    };
  }, [onComplete]);

  return (
    <motion.div
      dir="rtl"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.45, ease: [0.16, 1, 0.3, 1] } }}
      className="fixed top-0 left-0 right-0 bottom-0 w-full h-[100dvh] z-[100] flex flex-col items-center justify-center bg-[#F4F5F6] px-5 text-center select-none overflow-hidden"
      role="dialog"
      aria-label="شاشة الترحيب لمتجر سند"
    >
      <div className="mx-auto w-full max-w-md flex flex-col items-center justify-center text-center">
        {/* Official Sanad Logo — Sole Focal Anchor Centered Precisely in Viewport */}
        <div className="relative mx-auto w-full max-w-[320px] sm:max-w-[400px] flex items-center justify-center">
          {/* Ambient Golden Glow Behind the Moving Logo */}
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.65 }}
            animate={{
              opacity: [0, 0.45, 0.2, 0.42],
              scale: [0.65, 1.1, 0.94, 1.06],
            }}
            transition={{
              duration: 2.8,
              repeat: Infinity,
              repeatType: 'mirror',
              ease: 'easeInOut',
            }}
            className="absolute inset-6 rounded-full bg-gradient-to-r from-[#EA8C1E]/30 via-[#F59E0B]/35 to-[#C86D24]/30 blur-3xl pointer-events-none"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.78, y: 20 }}
            animate={{
              opacity: 1,
              scale: [0.78, 1.05, 1, 1.025, 1],
              y: [20, -6, 0, -5, 0],
              rotate: [0, 0.7, 0, -0.7, 0],
            }}
            transition={{
              opacity: { duration: 0.55, ease: [0.16, 1, 0.3, 1] },
              scale: {
                duration: 2.8,
                times: [0, 0.25, 0.45, 0.72, 1],
                ease: 'easeInOut',
                repeat: Infinity,
                repeatType: 'mirror',
              },
              y: {
                duration: 2.8,
                times: [0, 0.25, 0.45, 0.72, 1],
                ease: 'easeInOut',
                repeat: Infinity,
                repeatType: 'mirror',
              },
              rotate: {
                delay: 0.6,
                duration: 3.2,
                ease: 'easeInOut',
                repeat: Infinity,
                repeatType: 'mirror',
              },
            }}
            className="relative mx-auto w-full h-44 sm:h-52 px-6 py-4 rounded-3xl overflow-hidden bg-white sanad-light-surface border border-slate-200/80 shadow-md origin-center flex items-center justify-center"
          >
            <img
              src={SANAD_LOGO_URL}
              alt="شعار شركة سند"
              referrerPolicy="no-referrer"
              className="block mx-auto w-full h-full object-contain object-center"
            />

            {/* Sweeping Golden Metallic Sheen Across the Logo */}
            <motion.div
              aria-hidden="true"
              initial={{ x: '220%', opacity: 0 }}
              animate={{ x: '-220%', opacity: [0, 0.65, 0] }}
              transition={{
                delay: 0.45,
                duration: 1.35,
                repeat: Infinity,
                repeatDelay: 1.25,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="pointer-events-none absolute inset-y-0 left-1/2 -ml-14 w-28 -skew-x-12 bg-gradient-to-r from-transparent via-amber-200/75 to-transparent"
            />
          </motion.div>
        </div>

        <motion.div
          initial={{ scaleX: 0, opacity: 0 }}
          animate={{ scaleX: 1, opacity: 1 }}
          transition={{ delay: 0.55, duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="mx-auto w-36 h-[2.5px] bg-gradient-to-r from-transparent via-[#D97706] to-transparent mt-3 mb-4 origin-center"
        />

        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.7, duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="font-display text-xl sm:text-2xl font-bold text-[#13202C] tracking-tight text-center"
        >
          طبقاً لأحكام الشريعة الإسلامية
        </motion.p>

        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.95, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="mt-2 text-sm text-slate-600 text-center"
        >
          شركة سند للتوريدات والتجارة الإلكترونية — تأسست عام 2022
        </motion.p>

        <motion.button
          type="button"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.15, duration: 0.4 }}
          onClick={onComplete}
          className="mt-7 mx-auto px-6 py-2.5 text-sm font-semibold text-white bg-gradient-to-l from-[#B45309] to-[#D97706] rounded-lg hover:brightness-110 transition-all cursor-pointer whitespace-nowrap shadow-sm"
        >
          متابعة لتسجيل الدخول
        </motion.button>
      </div>
    </motion.div>
  );
}
