import { CarRide, Order, ReferralClaimDoc } from '../types';

/**
 * Sanad Loyalty & Referral Rewards Program (نقاط سند ومكافآت الإحالة)
 * All constants mirror the hardened bounds enforced in firestore.rules.
 */
export const LOYALTY_CONFIG = {
  /** 1 point earned per 10 EGP spent on delivered store/restaurant orders */
  egpPerOrderPoint: 10,
  /** 10 points = 1 EGP instant discount at checkout */
  pointsPerRedeemEgp: 10,
  /** Minimum redeemable points per order (50 pts = 5 EGP) */
  minRedeemPoints: 50,
  /** Maximum redeemable points per single order (2,500 pts = 250 EGP) */
  maxRedeemPointsPerOrder: 2500,
  /** Maximum discount EGP per single order */
  maxRedeemDiscountEgp: 250,
  /** Max percentage of eligible order subtotal coverable by loyalty points (25%) */
  maxOrderDiscountRatio: 0.25,
  /** Bonus points awarded to the referrer when a colleague activates their code (200 pts = 20 EGP) */
  referrerBonusPoints: 200,
  /** Welcome bonus points awarded to the invited colleague (150 pts = 15 EGP) */
  claimantBonusPoints: 150,
  /** Minimum points earned per completed Sanad Car ride */
  carRideMinPoints: 20,
} as const;

export type LoyaltyTierId = 'bronze' | 'silver' | 'gold' | 'platinum';

export interface LoyaltyTierInfo {
  id: LoyaltyTierId;
  labelAr: string;
  labelEn: string;
  minPoints: number;
  nextTierMinPoints: number | null;
  nextTierLabelAr: string | null;
  nextTierLabelEn: string | null;
  progressPercent: number;
  pointsToNextTier: number;
  accentHex: string;
  badgeBgClass: string;
  badgeTextClass: string;
}

export type LoyaltyLedgerType =
  | 'order_earned'
  | 'order_pending'
  | 'car_ride_earned'
  | 'referral_sent'
  | 'referral_welcome'
  | 'order_redeemed';

export interface LoyaltyLedgerItem {
  id: string;
  type: LoyaltyLedgerType;
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  pointsDelta: number;
  pending?: boolean;
  timestampMs: number;
}

export interface LoyaltySummary {
  availablePoints: number;
  availableValueEgp: number;
  pendingPoints: number;
  lifetimeEarnedPoints: number;
  totalSpentPoints: number;
  orderEarnedPoints: number;
  carRideEarnedPoints: number;
  referralEarnedPoints: number;
  welcomeBonusPoints: number;
  referralsCount: number;
  tier: LoyaltyTierInfo;
  ledger: LoyaltyLedgerItem[];
}

export const REFERRAL_CODE_REGEX = /^SND[A-Z0-9]{6}$/;

/**
 * Generates a deterministic, memorable, collision-resistant uppercase referral code
 * (format: SND + 6 base36/alphanumeric chars, e.g. SND4F9K2M) from a Firebase UID.
 */
export function generateDeterministicReferralCode(uid: string): string {
  const clean = (uid || '').trim();
  if (!clean) return 'SND000000';
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Excludes ambiguous 0/O/1/I
  let h1 = 2166136261;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 16777619);
    h2 = Math.imul(h2 ^ ch, 2246822507);
  }
  const combined = ((h1 >>> 0) * 4294967296 + (h2 >>> 0)) >>> 0;
  let state = (h1 ^ h2) >>> 0;
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    state = (Math.imul(state, 1664525) + 1013904223 + ((combined >>> (i * 4)) & 0xf)) >>> 0;
    suffix += alphabet[state % alphabet.length];
  }
  return `SND${suffix}`;
}

export function normalizeReferralCodeInput(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '');
}

export function calculateOrderEarnedPoints(finalTotal: number): number {
  if (!Number.isFinite(finalTotal) || finalTotal < LOYALTY_CONFIG.egpPerOrderPoint) return 0;
  return Math.floor(finalTotal / LOYALTY_CONFIG.egpPerOrderPoint);
}

export function calculateCarRideEarnedPoints(fareEgp: number): number {
  const safeFare = Number.isFinite(fareEgp) && fareEgp > 0 ? fareEgp : 0;
  return Math.max(
    LOYALTY_CONFIG.carRideMinPoints,
    Math.floor(safeFare / LOYALTY_CONFIG.egpPerOrderPoint)
  );
}

export function pointsToEgp(points: number): number {
  if (!Number.isFinite(points) || points <= 0) return 0;
  return Math.floor(points / LOYALTY_CONFIG.pointsPerRedeemEgp);
}

export function resolveLoyaltyTier(lifetimeEarnedPoints: number): LoyaltyTierInfo {
  const pts = Math.max(0, Math.floor(lifetimeEarnedPoints));
  if (pts >= 4000) {
    return {
      id: 'platinum',
      labelAr: 'عضو بلاتيني VIP',
      labelEn: 'Platinum VIP',
      minPoints: 4000,
      nextTierMinPoints: null,
      nextTierLabelAr: null,
      nextTierLabelEn: null,
      progressPercent: 100,
      pointsToNextTier: 0,
      accentHex: '#0F172A',
      badgeBgClass: 'bg-slate-900',
      badgeTextClass: 'text-amber-300',
    };
  }
  if (pts >= 1500) {
    const progress = Math.min(100, Math.round(((pts - 1500) / (4000 - 1500)) * 100));
    return {
      id: 'gold',
      labelAr: 'عضو ذهبي',
      labelEn: 'Gold Member',
      minPoints: 1500,
      nextTierMinPoints: 4000,
      nextTierLabelAr: 'البلاتيني VIP',
      nextTierLabelEn: 'Platinum VIP',
      progressPercent: progress,
      pointsToNextTier: 4000 - pts,
      accentHex: '#C86D24',
      badgeBgClass: 'bg-amber-100',
      badgeTextClass: 'text-amber-900',
    };
  }
  if (pts >= 500) {
    const progress = Math.min(100, Math.round(((pts - 500) / (1500 - 500)) * 100));
    return {
      id: 'silver',
      labelAr: 'عضو فضي',
      labelEn: 'Silver Member',
      minPoints: 500,
      nextTierMinPoints: 1500,
      nextTierLabelAr: 'الذهبي',
      nextTierLabelEn: 'Gold',
      progressPercent: progress,
      pointsToNextTier: 1500 - pts,
      accentHex: '#475569',
      badgeBgClass: 'bg-slate-200',
      badgeTextClass: 'text-slate-800',
    };
  }
  const progress = Math.min(100, Math.round((pts / 500) * 100));
  return {
    id: 'bronze',
    labelAr: 'عضو برونزي',
    labelEn: 'Bronze Member',
    minPoints: 0,
    nextTierMinPoints: 500,
    nextTierLabelAr: 'الفضي',
    nextTierLabelEn: 'Silver',
    progressPercent: progress,
    pointsToNextTier: 500 - pts,
    accentHex: '#9A4E12',
    badgeBgClass: 'bg-orange-100',
    badgeTextClass: 'text-orange-900',
  };
}

/**
 * Computes maximum points & EGP discount legally redeemable for a given cart subtotal
 * (after rewards & promo code, before COD shipping fee).
 * Always stays strictly within Firestore security rule invariants.
 */
export function calculateMaxRedeemableForOrder(
  availablePoints: number,
  eligibleOrderSubtotal: number
): { maxPoints: number; maxDiscountEgp: number; canRedeem: boolean } {
  const safePoints = Math.max(0, Math.floor(availablePoints));
  const safeSubtotal = Math.max(0, Math.floor(eligibleOrderSubtotal));
  if (safePoints < LOYALTY_CONFIG.minRedeemPoints || safeSubtotal <= 5) {
    return { maxPoints: 0, maxDiscountEgp: 0, canRedeem: false };
  }

  const maxDiscountByBalance = Math.floor(safePoints / LOYALTY_CONFIG.pointsPerRedeemEgp);
  const maxDiscountByRatio = Math.floor(safeSubtotal * LOYALTY_CONFIG.maxOrderDiscountRatio);
  const maxDiscountLeavingOneEgp = Math.max(0, safeSubtotal - 1);

  const maxDiscountEgp = Math.min(
    maxDiscountByBalance,
    maxDiscountByRatio,
    LOYALTY_CONFIG.maxRedeemDiscountEgp,
    maxDiscountLeavingOneEgp
  );

  const maxPoints = maxDiscountEgp * LOYALTY_CONFIG.pointsPerRedeemEgp;
  if (maxPoints < LOYALTY_CONFIG.minRedeemPoints || maxDiscountEgp <= 0) {
    return { maxPoints: 0, maxDiscountEgp: 0, canRedeem: false };
  }
  return { maxPoints, maxDiscountEgp, canRedeem: true };
}

function extractTimestampMs(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number' && Number.isFinite(ts)) return ts;
  if (ts instanceof Date) {
    const ms = ts.getTime();
    return Number.isFinite(ms) ? ms : 0;
  }
  if (typeof ts === 'string') {
    const parsed = Date.parse(ts);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  if (typeof ts === 'object' && ts !== null) {
    const obj = ts as { toMillis?: () => number; seconds?: number };
    if (typeof obj.toMillis === 'function') {
      try {
        const ms = obj.toMillis();
        return typeof ms === 'number' && Number.isFinite(ms) ? ms : 0;
      } catch {
        return 0;
      }
    }
    if (typeof obj.seconds === 'number' && Number.isFinite(obj.seconds)) {
      return obj.seconds * 1000;
    }
  }
  return 0;
}

export function calculateLoyaltySummary(params: {
  orders: Order[];
  completedCarRides: CarRide[];
  referralsSent: ReferralClaimDoc[];
  myReferralClaim: ReferralClaimDoc | null;
}): LoyaltySummary {
  const { orders, completedCarRides, referralsSent, myReferralClaim } = params;

  let orderEarnedPoints = 0;
  let pendingPoints = 0;
  let totalSpentPoints = 0;
  let carRideEarnedPoints = 0;
  let referralEarnedPoints = 0;
  let welcomeBonusPoints = 0;

  const ledger: LoyaltyLedgerItem[] = [];

  for (const order of orders) {
    const ts = extractTimestampMs(order.deliveredAt || order.createdAt);
    const earned = calculateOrderEarnedPoints(order.finalTotal);

    if (order.status === 'delivered' && earned > 0) {
      orderEarnedPoints += earned;
      ledger.push({
        id: `ord-earn-${order.id}`,
        type: 'order_earned',
        titleAr: `مكافأة طلب ${order.orderNumber}`,
        titleEn: `Order ${order.orderNumber} Reward`,
        subtitleAr: `طلب مكتمل بقيمة ${Math.round(order.finalTotal)} ج.م`,
        subtitleEn: `Delivered order (${Math.round(order.finalTotal)} EGP)`,
        pointsDelta: earned,
        timestampMs: ts,
      });
    } else if (order.status !== 'cancelled' && order.status !== 'delivered' && earned > 0) {
      pendingPoints += earned;
      ledger.push({
        id: `ord-pend-${order.id}`,
        type: 'order_pending',
        titleAr: `نقاط قيد التفعيل · طلب ${order.orderNumber}`,
        titleEn: `Pending Points · Order ${order.orderNumber}`,
        subtitleAr: 'تُضاف لرصيدك تلقائياً فور استلام الطلب',
        subtitleEn: 'Credits automatically upon delivery',
        pointsDelta: earned,
        pending: true,
        timestampMs: ts,
      });
    }

    if (
      order.status !== 'cancelled' &&
      typeof order.loyaltyPointsUsed === 'number' &&
      order.loyaltyPointsUsed > 0
    ) {
      const used = Math.floor(order.loyaltyPointsUsed);
      totalSpentPoints += used;
      ledger.push({
        id: `ord-redeem-${order.id}`,
        type: 'order_redeemed',
        titleAr: `استبدال نقاط في طلب ${order.orderNumber}`,
        titleEn: `Points Redeemed · Order ${order.orderNumber}`,
        subtitleAr: `خصم فوري ${Math.round(order.loyaltyDiscount || pointsToEgp(used))} ج.م`,
        subtitleEn: `Instant ${Math.round(order.loyaltyDiscount || pointsToEgp(used))} EGP discount`,
        pointsDelta: -used,
        timestampMs: extractTimestampMs(order.createdAt),
      });
    }
  }

  for (const ride of completedCarRides) {
    if (ride.status !== 'completed') continue;
    const pts = calculateCarRideEarnedPoints(ride.totalFareEgp);
    carRideEarnedPoints += pts;
    ledger.push({
      id: `ride-earn-${ride.id}`,
      type: 'car_ride_earned',
      titleAr: 'مكافأة رحلة سند كار',
      titleEn: 'Sanad Car Ride Reward',
      subtitleAr: ride.dropoffLabel
        ? `رحلة مكتملة إلى ${ride.dropoffLabel.slice(0, 48)}`
        : 'رحلة مكتملة عبر سند كار',
      subtitleEn: ride.dropoffLabel
        ? `Completed ride to ${ride.dropoffLabel.slice(0, 48)}`
        : 'Completed Sanad Car trip',
      pointsDelta: pts,
      timestampMs: extractTimestampMs(ride.completedAt || ride.createdAt),
    });
  }

  for (const claim of referralsSent) {
    const bonus = Math.max(0, Math.floor(claim.referrerBonusPoints || LOYALTY_CONFIG.referrerBonusPoints));
    referralEarnedPoints += bonus;
    ledger.push({
      id: `ref-sent-${claim.id}`,
      type: 'referral_sent',
      titleAr: `مكافأة دعوة زميل (${claim.claimantName || 'عضو جديد'})`,
      titleEn: `Colleague Referral Bonus (${claim.claimantName || 'New Member'})`,
      subtitleAr: `تم تفعيل كود دعوتك ${claim.referralCode}`,
      subtitleEn: `Activated your invite code ${claim.referralCode}`,
      pointsDelta: bonus,
      timestampMs: extractTimestampMs(claim.createdAt),
    });
  }

  if (myReferralClaim) {
    const bonus = Math.max(
      0,
      Math.floor(myReferralClaim.claimantBonusPoints || LOYALTY_CONFIG.claimantBonusPoints)
    );
    welcomeBonusPoints = bonus;
    ledger.push({
      id: `ref-welcome-${myReferralClaim.id}`,
      type: 'referral_welcome',
      titleAr: 'هدية ترحيبية لتفعيل كود الدعوة',
      titleEn: 'Referral Welcome Bonus',
      subtitleAr: `كود الدعوة ${myReferralClaim.referralCode}`,
      subtitleEn: `Invite code ${myReferralClaim.referralCode}`,
      pointsDelta: bonus,
      timestampMs: extractTimestampMs(myReferralClaim.createdAt),
    });
  }

  const lifetimeEarnedPoints =
    orderEarnedPoints + carRideEarnedPoints + referralEarnedPoints + welcomeBonusPoints;
  const availablePoints = Math.max(0, lifetimeEarnedPoints - totalSpentPoints);
  const availableValueEgp = pointsToEgp(availablePoints);
  const tier = resolveLoyaltyTier(lifetimeEarnedPoints);

  ledger.sort((a, b) => b.timestampMs - a.timestampMs);

  return {
    availablePoints,
    availableValueEgp,
    pendingPoints,
    lifetimeEarnedPoints,
    totalSpentPoints,
    orderEarnedPoints,
    carRideEarnedPoints,
    referralEarnedPoints,
    welcomeBonusPoints,
    referralsCount: referralsSent.length,
    tier,
    ledger,
  };
}
