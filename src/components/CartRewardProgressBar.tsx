import { motion } from 'motion/react';
import { CheckCircle2, Gift, Tag, Truck } from 'lucide-react';
import { CART_REWARD_CONFIG, CartRewardStatus, formatEGP } from '../utils/pricing';

interface CartRewardProgressBarProps {
  reward: CartRewardStatus;
}

function formatArabicUnits(count: number): string {
  if (count === 1) return 'منتج واحد';
  if (count === 2) return 'منتجين';
  if (count <= 10) return `${count} منتجات`;
  return `${count} منتج`;
}

export function CartRewardProgressBar({ reward }: CartRewardProgressBarProps) {
  const {
    freeShippingUnlocked,
    extraDiscountUnlocked,
    remainingForFreeShippingEgp,
    remainingForFreeShippingUnits,
    remainingForExtraDiscountEgp,
    remainingForExtraDiscountUnits,
    totalSaving,
    overallProgressPercent,
  } = reward;

  const progressScale = Math.max(0, Math.min(1, overallProgressPercent / 100));

  return (
    <section
      aria-label="تقدم مزايا الخصم الفوري والخصم الإضافي"
      className={`rounded-xl border p-4 transition-colors duration-200 ${
        extraDiscountUnlocked
          ? 'bg-emerald-50/75 border-emerald-200'
          : freeShippingUnlocked
          ? 'bg-amber-50/60 border-amber-200'
          : 'bg-[#F8F9FA] border-slate-200'
      }`}
    >
      {/* Headline Status Row */}
      <div className="flex items-start gap-2.5">
        <div
          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
            extraDiscountUnlocked
              ? 'bg-emerald-600 text-white'
              : freeShippingUnlocked
              ? 'bg-[#C86D24] text-white'
              : 'bg-[#13202C] text-white'
          }`}
        >
          {extraDiscountUnlocked ? (
            <Gift className="w-4 h-4" />
          ) : freeShippingUnlocked ? (
            <Tag className="w-4 h-4" />
          ) : (
            <Truck className="w-4 h-4" />
          )}
        </div>

        <div className="flex-1 min-w-0">
          {extraDiscountUnlocked ? (
            <>
              <div className="text-xs font-bold text-emerald-900">
                تهانينا! حصلت على خصم فوري {formatEGP(CART_REWARD_CONFIG.freeShippingSavingEgp)} + خصم إضافي 5%
              </div>
              <p className="text-[11px] text-emerald-800/90 mt-0.5 leading-relaxed">
                تم تطبيق مكافآت السلة تلقائياً بإجمالي توفير{' '}
                <strong className="font-mono-nums">{formatEGP(totalSaving)}</strong> (تُحتسب مصاريف التوصيل بشكل منفصل).
              </p>
            </>
          ) : freeShippingUnlocked ? (
            <>
              <div className="text-xs font-bold text-[#13202C]">
                تم تفعيل خصم فوري {formatEGP(CART_REWARD_CONFIG.freeShippingSavingEgp)} على سلتك بنجاح
              </div>
              <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                تبقّى{' '}
                <strong className="font-mono-nums text-[#C86D24]">
                  {formatEGP(remainingForExtraDiscountEgp)}
                </strong>{' '}
                أو{' '}
                <strong className="font-mono-nums text-[#C86D24]">
                  {formatArabicUnits(remainingForExtraDiscountUnits)}
                </strong>{' '}
                للحصول على <strong className="text-[#13202C]">خصم إضافي 5%</strong> على كامل السلة.
              </p>
            </>
          ) : (
            <>
              <div className="text-xs font-bold text-[#13202C]">
                اقتربت من خصم فوري {formatEGP(CART_REWARD_CONFIG.freeShippingSavingEgp)} والخصم الإضافي
              </div>
              <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                أضف منتجات بقيمة{' '}
                <strong className="font-mono-nums text-[#C86D24]">
                  {formatEGP(remainingForFreeShippingEgp)}
                </strong>{' '}
                أو{' '}
                <strong className="font-mono-nums text-[#C86D24]">
                  {formatArabicUnits(remainingForFreeShippingUnits)}
                </strong>{' '}
                للحصول على <strong className="text-[#13202C]">خصم فوري {formatEGP(CART_REWARD_CONFIG.freeShippingSavingEgp)}</strong>.
              </p>
            </>
          )}
        </div>

        <span
          className={`font-mono-nums text-xs font-extrabold shrink-0 ${
            extraDiscountUnlocked
              ? 'text-emerald-700'
              : freeShippingUnlocked
              ? 'text-[#C86D24]'
              : 'text-[#13202C]'
          }`}
        >
          {overallProgressPercent}%
        </span>
      </div>

      {/* Dynamic RTL Progress Track (Compositor-Only scaleX Animation) */}
      <div className="mt-3.5 relative">
        <div
          role="progressbar"
          aria-valuenow={overallProgressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="نسبة التقدم نحو الخصم الفوري والخصم الإضافي"
          className="h-2.5 w-full rounded-full bg-slate-200/90 overflow-hidden relative"
        >
          <motion.div
            initial={false}
            animate={{ scaleX: progressScale }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className={`h-full w-full origin-right rounded-full ${
              extraDiscountUnlocked
                ? 'bg-gradient-to-l from-emerald-600 to-emerald-500'
                : 'bg-gradient-to-l from-[#B45309] via-[#D97706] to-[#F59E0B]'
            }`}
          />
        </div>

        {/* Center 50% Milestone Marker */}
        <div
          aria-hidden="true"
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-1.5 h-3.5 rounded-full bg-white border border-slate-300 shadow-2xs"
        />
      </div>

      {/* Clean Unboxed Milestone Labels */}
      <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px]">
        <div
          className={`inline-flex items-center gap-1 font-medium ${
            freeShippingUnlocked ? 'text-emerald-700 font-semibold' : 'text-slate-500'
          }`}
        >
          {freeShippingUnlocked ? (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <Tag className="w-3.5 h-3.5 shrink-0 text-slate-400" />
          )}
          <span className="tabular-nums">
            خصم فوري {formatEGP(CART_REWARD_CONFIG.freeShippingSavingEgp)} ({formatEGP(CART_REWARD_CONFIG.freeShippingMinEgp)} أو{' '}
            {CART_REWARD_CONFIG.freeShippingMinUnits} منتجات)
          </span>
        </div>

        <div
          className={`inline-flex items-center gap-1 font-medium ${
            extraDiscountUnlocked ? 'text-emerald-700 font-semibold' : 'text-slate-500'
          }`}
        >
          {extraDiscountUnlocked ? (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <Tag className="w-3.5 h-3.5 shrink-0 text-slate-400" />
          )}
          <span className="tabular-nums">
            خصم إضافي 5% ({formatEGP(CART_REWARD_CONFIG.extraDiscountMinEgp)})
          </span>
        </div>
      </div>
    </section>
  );
}
