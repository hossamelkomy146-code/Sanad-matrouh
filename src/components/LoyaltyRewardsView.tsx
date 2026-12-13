import React, { useState } from 'react';
import {
  Award,
  Car,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Gift,
  Share2,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  UserPlus,
  Users,
} from 'lucide-react';
import { ReferralClaimDoc } from '../types';
import {
  LOYALTY_CONFIG,
  LoyaltyLedgerItem,
  LoyaltySummary,
  pointsToEgp,
} from '../utils/loyaltyPoints';
import { formatEGP } from '../utils/pricing';
import { triggerHaptic } from '../utils/appExperience';
import { useLanguage } from '../i18n/LanguageContext';
import { ClaimReferralResult } from '../hooks/useLoyaltyPoints';

interface LoyaltyRewardsViewProps {
  userUid: string | null;
  loyaltySummary: LoyaltySummary;
  personalReferralCode: string;
  myReferralClaim: ReferralClaimDoc | null;
  claimingReferral: boolean;
  onClaimReferralCode: (code: string) => Promise<ClaimReferralResult>;
  onGoToStore: () => void;
  onGoToAuth: () => void;
  variant?: 'full' | 'compact';
  onOpenFullView?: () => void;
}

function formatLedgerDate(ms: number, isEn: boolean): string {
  if (!ms) return '';
  try {
    return new Date(ms).toLocaleDateString(isEn ? 'en-US' : 'ar-EG', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

function renderLedgerIcon(type: LoyaltyLedgerItem['type']) {
  switch (type) {
    case 'order_earned':
      return <ShoppingBag className="w-4 h-4 text-emerald-700" />;
    case 'order_pending':
      return <Clock className="w-4 h-4 text-amber-700" />;
    case 'car_ride_earned':
      return <Car className="w-4 h-4 text-sky-700" />;
    case 'referral_sent':
      return <Users className="w-4 h-4 text-[#C86D24]" />;
    case 'referral_welcome':
      return <Gift className="w-4 h-4 text-[#C86D24]" />;
    case 'order_redeemed':
      return <Sparkles className="w-4 h-4 text-slate-600" />;
  }
}

export function LoyaltyRewardsView({
  userUid,
  loyaltySummary,
  personalReferralCode,
  myReferralClaim,
  claimingReferral,
  onClaimReferralCode,
  onGoToStore,
  onGoToAuth,
  variant = 'full',
  onOpenFullView,
}: LoyaltyRewardsViewProps) {
  const { isEn, dir } = useLanguage();
  const [copied, setCopied] = useState(false);
  const [referralInput, setReferralInput] = useState('');
  const [claimFeedback, setClaimFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const shareText = isEn
    ? `Join me on SANAD! Use my referral code ${personalReferralCode} in your account to get +${LOYALTY_CONFIG.claimantBonusPoints} welcome points (${pointsToEgp(LOYALTY_CONFIG.claimantBonusPoints)} EGP instant discount) on your next order.`
    : `انضم معي في منصة سند! استخدم كود الدعوة الخاص بي (${personalReferralCode}) من صفحة «نقاط سند» واحصل فوراً على +${LOYALTY_CONFIG.claimantBonusPoints} نقطة ترحيبية (خصم ${pointsToEgp(LOYALTY_CONFIG.claimantBonusPoints)} ج.م على طلبك القادم).`;

  async function handleCopyCode() {
    if (!personalReferralCode) return;
    triggerHaptic('light');
    try {
      await navigator.clipboard.writeText(personalReferralCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback copy via textarea
      const el = document.createElement('textarea');
      el.value = personalReferralCode;
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  }

  async function handleShareReferral() {
    triggerHaptic('light');
    const url = typeof window !== 'undefined' ? window.location.origin : '';
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: isEn ? 'SANAD Loyalty Invite' : 'دعوة من منصة سند',
          text: shareText,
          url,
        });
        return;
      } catch {
        // Fall through to WhatsApp link or clipboard
      }
    }
    const waHref = `https://wa.me/?text=${encodeURIComponent(`${shareText}\n${url}`)}`;
    const link = document.createElement('a');
    link.href = waHref;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.click();
  }

  async function handleSubmitReferralClaim(e: React.FormEvent) {
    e.preventDefault();
    if (!referralInput.trim()) return;
    setClaimFeedback(null);
    const res = await onClaimReferralCode(referralInput);
    if (res.ok) {
      triggerHaptic('success');
      setReferralInput('');
      setClaimFeedback({ type: 'success', text: res.message });
    } else {
      setClaimFeedback({ type: 'error', text: res.message });
    }
  }

  // Compact card embedded inside CustomerAuthView
  if (variant === 'compact') {
    return (
      <div
        dir={dir}
        className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-[#C86D24] flex items-center justify-center shrink-0">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-sm sm:text-base font-bold text-[#13202C]">
                {isEn ? 'SANAD Loyalty Points & Referrals' : 'نقاط سند ومكافآت الإحالة'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {isEn
                  ? `${loyaltySummary.tier.labelEn} · 10 pts = 1 EGP instant cart discount`
                  : `${loyaltySummary.tier.labelAr} · كل 10 نقاط = 1 ج.م خصم فوري في السلة`}
              </p>
            </div>
          </div>

          {onOpenFullView && (
            <button
              type="button"
              onClick={onOpenFullView}
              className="px-3.5 py-2 text-xs font-bold text-white bg-[#13202C] hover:bg-[#C86D24] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              {isEn ? 'Open Rewards Center' : 'عرض السجل ودعوة الزملاء'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-xl bg-[#F8F9FA] border border-slate-200/80 p-3">
            <div className="text-[11px] text-slate-500">
              {isEn ? 'Available Points' : 'رصيدك المتاح'}
            </div>
            <div className="font-mono-nums text-lg sm:text-xl font-extrabold text-[#13202C] mt-0.5">
              {loyaltySummary.availablePoints.toLocaleString(isEn ? 'en-US' : 'ar-EG')}
            </div>
            <div className="text-[11px] font-bold text-[#C86D24] font-mono-nums">
              = {formatEGP(loyaltySummary.availableValueEgp)}
            </div>
          </div>

          <div className="rounded-xl bg-[#F8F9FA] border border-slate-200/80 p-3">
            <div className="text-[11px] text-slate-500">
              {isEn ? 'Pending Points' : 'قيد التفعيل'}
            </div>
            <div className="font-mono-nums text-lg sm:text-xl font-extrabold text-amber-700 mt-0.5">
              +{loyaltySummary.pendingPoints.toLocaleString(isEn ? 'en-US' : 'ar-EG')}
            </div>
            <div className="text-[11px] text-slate-500">
              {isEn ? 'On delivery' : 'عند الاستلام'}
            </div>
          </div>

          <div className="rounded-xl bg-[#F8F9FA] border border-slate-200/80 p-3">
            <div className="text-[11px] text-slate-500">
              {isEn ? 'Invited Colleagues' : 'الزملاء المدعوون'}
            </div>
            <div className="font-mono-nums text-lg sm:text-xl font-extrabold text-emerald-700 mt-0.5">
              {loyaltySummary.referralsCount}
            </div>
            <div className="text-[11px] text-emerald-700 font-semibold">
              +{LOYALTY_CONFIG.referrerBonusPoints} {isEn ? 'pts each' : 'نقطة / دعوة'}
            </div>
          </div>
        </div>

        {personalReferralCode && (
          <div className="flex flex-wrap items-center justify-between gap-2.5 p-3 rounded-xl bg-amber-50/70 border border-amber-200">
            <div className="text-xs">
              <span className="text-slate-600">{isEn ? 'Your invite code:' : 'كود دعوتك:'} </span>
              <span dir="ltr" className="font-mono-nums font-extrabold text-[#13202C] tracking-wider">
                {personalReferralCode}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white border border-slate-300 hover:border-[#C86D24] text-[#13202C] text-[11px] font-bold rounded-lg transition-colors cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? (isEn ? 'Copied' : 'تم النسخ') : isEn ? 'Copy' : 'نسخ'}</span>
              </button>
              <button
                type="button"
                onClick={handleShareReferral}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-[11px] font-bold rounded-lg transition-colors cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>{isEn ? 'Invite' : 'دعوة زميل'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Full dedicated page view
  return (
    <div dir={dir} className="max-w-4xl mx-auto py-4 space-y-6">
      {/* 1. Primary Points Balance & Tier Hero Card */}
      <section className="bg-[#13202C] text-white rounded-2xl p-6 sm:p-8 shadow-sm overflow-hidden relative">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-[#F59E0B]">
              <Award className="w-4 h-4" />
              <span>{isEn ? 'SANAD Loyalty & Referral Rewards' : 'برنامج نقاط سند ومكافآت الإحالة'}</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="text-slate-200">
                {isEn ? loyaltySummary.tier.labelEn : loyaltySummary.tier.labelAr}
              </span>
            </div>

            {userUid ? (
              <div className="flex flex-wrap items-baseline gap-3">
                <span className="font-mono-nums text-4xl sm:text-5xl font-extrabold tracking-tight text-white">
                  {loyaltySummary.availablePoints.toLocaleString(isEn ? 'en-US' : 'ar-EG')}
                </span>
                <span className="text-sm font-semibold text-slate-300">
                  {isEn ? 'Available Points' : 'نقطة متاحة'}
                </span>
                <span className="font-mono-nums text-base sm:text-lg font-bold text-[#F59E0B]">
                  ({formatEGP(loyaltySummary.availableValueEgp)})
                </span>
              </div>
            ) : (
              <div className="space-y-2">
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold">
                  {isEn ? 'Earn Points on Every Order & Ride' : 'اكسب نقاط مع كل طلب ورحلة ووفّر في السلة'}
                </h1>
                <p className="text-xs sm:text-sm text-slate-300 max-w-xl leading-relaxed">
                  {isEn
                    ? 'Sign in to start collecting SANAD points on store orders, restaurants, Sanad Car rides, and colleague referrals.'
                    : 'سجّل الدخول لتبدأ في تجميع نقاط سند مع كل طلب من المتجر أو المطاعم أو رحلة سند كار أو دعوة زميل عمل، واستبدلها بخصم فوري في السلة.'}
                </p>
              </div>
            )}

            {userUid && (
              <p className="text-xs text-slate-300 leading-relaxed max-w-xl">
                {isEn
                  ? 'Every 10 points = 1 EGP instant discount at checkout (min 50 pts, up to 25% of your order).'
                  : 'كل 10 نقاط = 1 ج.م خصم فوري عند إتمام الطلب في السلة (الحد الأدنى للاستبدال 50 نقطة = 5 ج.م، وحتى 25% من قيمة الطلب).'}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {userUid ? (
              <button
                type="button"
                onClick={onGoToStore}
                className="inline-flex items-center gap-2 px-5 py-3 bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs sm:text-sm font-bold rounded-xl transition-colors cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>{isEn ? 'Shop & Redeem Points' : 'تسوّق واستبدل نقاطك'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onGoToAuth}
                className="inline-flex items-center gap-2 px-5 py-3 bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs sm:text-sm font-bold rounded-xl transition-colors cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>{isEn ? 'Sign In to Activate Rewards' : 'سجّل الدخول لتفعيل النقاط'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Tier Progress Bar & Key Breakdown */}
        {userUid && (
          <div className="mt-6 pt-5 border-t border-white/10 space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-semibold">
                  {isEn
                    ? `Lifetime Earned: ${loyaltySummary.lifetimeEarnedPoints.toLocaleString('en-US')} pts`
                    : `إجمالي النقاط المكتسبة: ${loyaltySummary.lifetimeEarnedPoints.toLocaleString('ar-EG')} نقطة`}
                </span>
                {loyaltySummary.tier.nextTierLabelAr ? (
                  <span className="text-[#F59E0B] font-semibold font-mono-nums">
                    {isEn
                      ? `${loyaltySummary.tier.pointsToNextTier} pts to ${loyaltySummary.tier.nextTierLabelEn}`
                      : `متبقٍ ${loyaltySummary.tier.pointsToNextTier.toLocaleString('ar-EG')} نقطة للوصول للمستوى ${loyaltySummary.tier.nextTierLabelAr}`}
                  </span>
                ) : (
                  <span className="text-[#F59E0B] font-bold">
                    {isEn ? 'Highest VIP Tier Unlocked' : 'أعلى مستوى عضوية VIP'}
                  </span>
                )}
              </div>
              <div className="h-2 rounded-full bg-white/15 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#F59E0B] transition-all duration-500"
                  style={{ width: `${Math.max(4, loyaltySummary.tier.progressPercent)}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="rounded-xl bg-white/8 border border-white/10 px-3.5 py-2.5">
                <div className="text-slate-300 text-[11px]">
                  {isEn ? 'Pending Orders' : 'نقاط قيد التفعيل'}
                </div>
                <div className="font-mono-nums text-base font-extrabold text-[#F59E0B] mt-0.5">
                  +{loyaltySummary.pendingPoints.toLocaleString(isEn ? 'en-US' : 'ar-EG')}
                </div>
              </div>
              <div className="rounded-xl bg-white/8 border border-white/10 px-3.5 py-2.5">
                <div className="text-slate-300 text-[11px]">
                  {isEn ? 'From Orders & Rides' : 'من الطلبات والرحلات'}
                </div>
                <div className="font-mono-nums text-base font-extrabold text-white mt-0.5">
                  {(loyaltySummary.orderEarnedPoints + loyaltySummary.carRideEarnedPoints).toLocaleString(
                    isEn ? 'en-US' : 'ar-EG'
                  )}
                </div>
              </div>
              <div className="rounded-xl bg-white/8 border border-white/10 px-3.5 py-2.5">
                <div className="text-slate-300 text-[11px]">
                  {isEn ? 'From Referrals' : 'من مكافآت الإحالة'}
                </div>
                <div className="font-mono-nums text-base font-extrabold text-emerald-300 mt-0.5">
                  {(loyaltySummary.referralEarnedPoints + loyaltySummary.welcomeBonusPoints).toLocaleString(
                    isEn ? 'en-US' : 'ar-EG'
                  )}
                </div>
              </div>
              <div className="rounded-xl bg-white/8 border border-white/10 px-3.5 py-2.5">
                <div className="text-slate-300 text-[11px]">
                  {isEn ? 'Redeemed Savings' : 'نقاط تم استبدالها'}
                </div>
                <div className="font-mono-nums text-base font-extrabold text-slate-200 mt-0.5">
                  {loyaltySummary.totalSpentPoints.toLocaleString(isEn ? 'en-US' : 'ar-EG')}
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 2. Colleague Referral Program (Invite + Claim Code) */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Invite Colleagues Card */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-[#C86D24] flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#13202C]">
                {isEn ? 'Invite Colleagues & Earn Together' : 'ادعُ زملاءك في العمل واكسب معهم'}
              </h2>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                {isEn
                  ? `Share your personal code. You earn +${LOYALTY_CONFIG.referrerBonusPoints} pts (${pointsToEgp(LOYALTY_CONFIG.referrerBonusPoints)} EGP) and your colleague gets +${LOYALTY_CONFIG.claimantBonusPoints} welcome pts (${pointsToEgp(LOYALTY_CONFIG.claimantBonusPoints)} EGP) instantly!`
                  : `شارك كود دعوتك مع زملائك أو أصدقائك: تكسب أنت +${LOYALTY_CONFIG.referrerBonusPoints} نقطة (${pointsToEgp(LOYALTY_CONFIG.referrerBonusPoints)} ج.م) ويحصل زميلك فوراً على +${LOYALTY_CONFIG.claimantBonusPoints} نقطة ترحيبية (${pointsToEgp(LOYALTY_CONFIG.claimantBonusPoints)} ج.م).`}
              </p>
            </div>
          </div>

          {userUid ? (
            <>
              <div className="p-4 rounded-xl bg-[#F8F9FA] border border-slate-200 flex items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] font-semibold text-slate-500">
                    {isEn ? 'Your Personal Referral Code' : 'كود الإحالة الشخصي الخاص بك'}
                  </div>
                  <div
                    dir="ltr"
                    className="font-mono-nums text-2xl font-extrabold text-[#13202C] tracking-widest mt-1"
                  >
                    {personalReferralCode}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-white border border-slate-300 hover:border-[#C86D24] text-[#13202C] text-xs font-bold rounded-xl transition-colors cursor-pointer shrink-0"
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-600" />
                      <span className="text-emerald-700">{isEn ? 'Copied!' : 'تم النسخ'}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 text-[#C86D24]" />
                      <span>{isEn ? 'Copy Code' : 'نسخ الكود'}</span>
                    </>
                  )}
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-slate-600">
                  {isEn ? 'Colleagues joined via your code:' : 'زملاء انضموا بكودك:'}{' '}
                  <strong className="font-mono-nums text-[#13202C]">
                    {loyaltySummary.referralsCount}
                  </strong>
                </div>
                <button
                  type="button"
                  onClick={handleShareReferral}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                  <span>{isEn ? 'Share via WhatsApp' : 'مشاركة الدعوة عبر واتساب'}</span>
                </button>
              </div>
            </>
          ) : (
            <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-amber-950">
              {isEn
                ? 'Sign in to unlock your personal referral code and start earning 200 points per colleague.'
                : 'سجّل الدخول لإظهار كود الدعوة الخاص بك والبدء في كسب 200 نقطة عن كل زميل.'}
            </div>
          )}
        </div>

        {/* Claim a Colleague's Referral Code Card */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
              <Gift className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#13202C]">
                {isEn ? 'Were You Invited by a Colleague?' : 'هل لديك كود دعوة من زميل؟'}
              </h2>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                {isEn
                  ? `Enter your colleague's invite code once to unlock +${LOYALTY_CONFIG.claimantBonusPoints} welcome points immediately.`
                  : `أدخل كود دعوة زميلك مرة واحدة لتحصل فوراً على +${LOYALTY_CONFIG.claimantBonusPoints} نقطة ترحيبية (${pointsToEgp(LOYALTY_CONFIG.claimantBonusPoints)} ج.م) جاهزة للاستبدال في السلة.`}
              </p>
            </div>
          </div>

          {!userUid ? (
            <button
              type="button"
              onClick={onGoToAuth}
              className="w-full py-2.5 px-4 bg-[#13202C] hover:bg-[#1E3142] text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
            >
              {isEn ? 'Sign In to Enter Code' : 'سجّل الدخول لتفعيل كود الدعوة'}
            </button>
          ) : myReferralClaim ? (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-3 text-xs text-emerald-900">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-bold">
                  {isEn ? 'Welcome referral bonus activated!' : 'تم تفعيل مكافأة الإحالة الترحيبية بنجاح!'}
                </div>
                <p className="text-emerald-800 leading-relaxed">
                  {isEn
                    ? `Code ${myReferralClaim.referralCode} credited +${myReferralClaim.claimantBonusPoints} points to your balance.`
                    : `تم استخدام الكود ${myReferralClaim.referralCode} وإضافة +${myReferralClaim.claimantBonusPoints} نقطة لرصيدك.`}
                </p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmitReferralClaim} className="space-y-3">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={referralInput}
                  onChange={(e) => setReferralInput(e.target.value.toUpperCase())}
                  maxLength={12}
                  dir="ltr"
                  placeholder="SND4F9K2M"
                  className="flex-1 font-mono-nums text-sm uppercase px-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24] focus:bg-white text-center tracking-wider"
                />
                <button
                  type="submit"
                  disabled={claimingReferral || referralInput.trim().length < 6}
                  className="px-4 py-2.5 bg-[#13202C] hover:bg-[#C86D24] text-white text-xs font-bold rounded-xl disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
                >
                  {claimingReferral
                    ? isEn
                      ? 'Activating...'
                      : 'جاري التفعيل...'
                    : isEn
                      ? 'Claim +150 pts'
                      : 'تفعيل الكود'}
                </button>
              </div>

              {claimFeedback && (
                <p
                  className={`text-xs rounded-xl p-3 border leading-relaxed ${
                    claimFeedback.type === 'success'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-rose-50 text-rose-700 border-rose-200'
                  }`}
                >
                  {claimFeedback.text}
                </p>
              )}
            </form>
          )}
        </div>
      </section>

      {/* 3. How to Earn & Redeem Rules (Clean 3-Column Strip) */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-[#C86D24]" />
          <h2 className="font-display text-base font-bold text-[#13202C]">
            {isEn ? 'How SANAD Points Work' : 'كيف تكسب وتستبدل نقاط سند؟'}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div className="p-4 rounded-xl bg-[#F8F9FA] border border-slate-200/80 space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#13202C]">
              <ShoppingBag className="w-4 h-4 text-[#C86D24]" />
              <span>{isEn ? 'Store & Restaurants' : 'طلبات المتجر والمطاعم'}</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {isEn
                ? 'Earn 1 point for every 10 EGP spent on delivered supermarket, bakery, sweets & restaurant orders.'
                : 'اكسب نقطة واحدة مقابل كل 10 ج.م على جميع طلبات المتجر والمخبوزات والحلويات والمطاعم فور الاستلام.'}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#F8F9FA] border border-slate-200/80 space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#13202C]">
              <Car className="w-4 h-4 text-[#C86D24]" />
              <span>{isEn ? 'Sanad Car Rides' : 'رحلات سند كار'}</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {isEn
                ? `Earn at least +${LOYALTY_CONFIG.carRideMinPoints} points on every completed Sanad Car ride automatically.`
                : `اكسب +${LOYALTY_CONFIG.carRideMinPoints} نقطة على الأقل تلقائياً مع كل رحلة مكتملة عبر سند كار.`}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#F8F9FA] border border-slate-200/80 space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#13202C]">
              <Sparkles className="w-4 h-4 text-[#C86D24]" />
              <span>{isEn ? 'Instant Cart Discount' : 'خصم فوري في السلة'}</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {isEn
                ? 'Convert points directly in your shopping cart (10 pts = 1 EGP, up to 25% off per order).'
                : 'فعّل خيار استبدال النقاط داخل سلة المشتريات بضغطة واحدة (10 نقاط = 1 ج.م، حتى 25% من قيمة الطلب).'}
            </p>
          </div>
        </div>
      </section>

      {/* 4. Points Activity Ledger */}
      {userUid && (
        <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-[#13202C]">
                {isEn ? 'Points Activity History' : 'سجل حركة نقاط سند'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {isEn
                  ? 'All earned, pending, and redeemed loyalty transactions'
                  : 'جميع النقاط المكتسبة وقيد التفعيل والمستبدلة في حسابك'}
              </p>
            </div>
            <span className="font-mono-nums text-xs font-bold text-slate-600">
              {loyaltySummary.ledger.length} {isEn ? 'entries' : 'حركة'}
            </span>
          </div>

          {loyaltySummary.ledger.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-[#C86D24] flex items-center justify-center mx-auto">
                <Award className="w-6 h-6" />
              </div>
              <div className="text-sm font-bold text-[#13202C]">
                {isEn ? 'No points activity yet' : 'لا توجد حركات نقاط بعد'}
              </div>
              <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                {isEn
                  ? 'Place your first order, take a Sanad Car ride, or share your invite code above to start collecting points.'
                  : 'ابدأ أول طلب من المتجر أو شارك كود دعوتك مع زميلك بالأعلى لتبدأ في تجميع النقاط فوراً.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {loyaltySummary.ledger.slice(0, 30).map((item) => {
                const isPositive = item.pointsDelta > 0;
                const dateLabel = formatLedgerDate(item.timestampMs, isEn);
                return (
                  <div
                    key={item.id}
                    className="px-5 sm:px-6 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F8F9FA]/70 transition-colors"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200/70 flex items-center justify-center shrink-0 mt-0.5">
                        {renderLedgerIcon(item.type)}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-bold text-[#13202C] leading-snug">
                          {isEn ? item.titleEn : item.titleAr}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {isEn ? item.subtitleEn : item.subtitleAr}
                          {dateLabel && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span className="font-mono-nums">{dateLabel}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="text-end shrink-0">
                      <div
                        dir="ltr"
                        className={`font-mono-nums text-sm font-extrabold ${
                          item.pending
                            ? 'text-amber-700'
                            : isPositive
                              ? 'text-emerald-700'
                              : 'text-slate-700'
                        }`}
                      >
                        {isPositive ? `+${item.pointsDelta}` : item.pointsDelta}{' '}
                        <span className="text-[11px] font-semibold">
                          {isEn ? 'pts' : 'نقطة'}
                        </span>
                      </div>
                      {item.pending && (
                        <div className="text-[10px] font-semibold text-amber-700">
                          {isEn ? 'Pending' : 'قيد التفعيل'}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
