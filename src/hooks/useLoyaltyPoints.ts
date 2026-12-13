import { useEffect, useMemo, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { CarRide, Order, ReferralClaimDoc, ReferralCodeDoc, UserProfile } from '../types';
import {
  calculateLoyaltySummary,
  generateDeterministicReferralCode,
  LOYALTY_CONFIG,
  LoyaltySummary,
  normalizeReferralCodeInput,
  REFERRAL_CODE_REGEX,
} from '../utils/loyaltyPoints';

interface UseLoyaltyPointsParams {
  userUid: string | null;
  isVerifiedUser: boolean;
  userProfile: UserProfile | null;
  userDisplayName: string | null;
  customerOrders: Order[];
}

export interface ClaimReferralResult {
  ok: boolean;
  message: string;
}

export function useLoyaltyPoints({
  userUid,
  isVerifiedUser,
  userProfile,
  userDisplayName,
  customerOrders,
}: UseLoyaltyPointsParams) {
  const [referralsSent, setReferralsSent] = useState<ReferralClaimDoc[]>([]);
  const [myReferralClaim, setMyReferralClaim] = useState<ReferralClaimDoc | null>(null);
  const [completedCarRides, setCompletedCarRides] = useState<CarRide[]>([]);
  const [claimingReferral, setClaimingReferral] = useState(false);

  const personalReferralCode = useMemo(
    () => (userUid ? generateDeterministicReferralCode(userUid) : ''),
    [userUid]
  );

  // 1. Idempotently publish user's personal referral code so colleagues can look it up by exact code
  useEffect(() => {
    if (!userUid || !isVerifiedUser || !personalReferralCode) return;
    let cancelled = false;
    const ownerName = (
      userProfile?.fullName?.trim() ||
      userDisplayName?.trim() ||
      'عميل سند'
    ).slice(0, 80);
    const companyName = (userProfile?.companyName?.trim() || '').slice(0, 140);

    async function ensurePersonalReferralCode() {
      const codeRef = doc(db, 'referralCodes', personalReferralCode);
      try {
        const snap = await getDoc(codeRef);
        if (cancelled || snap.exists()) return;
        const payload: Record<string, unknown> = {
          code: personalReferralCode,
          ownerUid: userUid,
          ownerName: ownerName.length >= 2 ? ownerName : 'عميل سند',
          companyName,
          createdAt: serverTimestamp(),
        };
        await setDoc(codeRef, payload);
      } catch (err) {
        // Non-blocking: ignore if offline or already claimed by another session
        const code = (err as { code?: string } | null)?.code;
        if (code !== 'permission-denied' && code !== 'unavailable') {
          console.warn('Referral code sync skipped:', err);
        }
      }
    }

    void ensurePersonalReferralCode();
    return () => {
      cancelled = true;
    };
  }, [userUid, isVerifiedUser, personalReferralCode, userProfile?.fullName, userProfile?.companyName, userDisplayName]);

  // 2. Listen to referrals made BY this user (colleagues who used their code)
  useEffect(() => {
    if (!userUid || !isVerifiedUser) {
      setReferralsSent([]);
      return;
    }

    const q = query(collection(db, 'referralClaims'), where('referrerUid', '==', userUid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: ReferralClaimDoc[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ReferralClaimDoc, 'id'>),
        }));
        setReferralsSent(list);
      },
      (err) => {
        if (err.code !== 'permission-denied') {
          handleFirestoreError(err, OperationType.LIST, 'referralClaims');
        }
      }
    );
    return () => unsub();
  }, [userUid, isVerifiedUser]);

  // 3. Listen to this user's own referral claim (one-time welcome bonus doc keyed by userUid)
  useEffect(() => {
    if (!userUid || !isVerifiedUser) {
      setMyReferralClaim(null);
      return;
    }

    const unsub = onSnapshot(
      doc(db, 'referralClaims', userUid),
      (snap) => {
        if (snap.exists()) {
          setMyReferralClaim({
            id: snap.id,
            ...(snap.data() as Omit<ReferralClaimDoc, 'id'>),
          });
        } else {
          setMyReferralClaim(null);
        }
      },
      (err) => {
        if (err.code !== 'permission-denied') {
          handleFirestoreError(err, OperationType.GET, `referralClaims/${userUid}`);
        }
      }
    );
    return () => unsub();
  }, [userUid, isVerifiedUser]);

  // 4. Listen to customer's completed Sanad Car rides for ride loyalty points
  useEffect(() => {
    if (!userUid || !isVerifiedUser) {
      setCompletedCarRides([]);
      return;
    }

    const q = query(collection(db, 'carRides'), where('customerId', '==', userUid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const completed = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CarRide, 'id'>) }))
          .filter((r) => r.status === 'completed');
        setCompletedCarRides(completed);
      },
      (err) => {
        if (err.code !== 'permission-denied') {
          handleFirestoreError(err, OperationType.LIST, 'carRides');
        }
      }
    );
    return () => unsub();
  }, [userUid, isVerifiedUser]);

  const loyaltySummary: LoyaltySummary = useMemo(
    () =>
      calculateLoyaltySummary({
        orders: customerOrders,
        completedCarRides,
        referralsSent,
        myReferralClaim,
      }),
    [customerOrders, completedCarRides, referralsSent, myReferralClaim]
  );

  async function claimReferralCode(rawInput: string): Promise<ClaimReferralResult> {
    if (!userUid || !isVerifiedUser) {
      return {
        ok: false,
        message: 'يرجى تسجيل الدخول بحساب موثّق أولاً لتفعيل كود الدعوة وكسب النقاط.',
      };
    }
    if (myReferralClaim) {
      return {
        ok: false,
        message: `لقد قمت بالفعل بتفعيل كود الدعوة (${myReferralClaim.referralCode}) وحصلت على مكافأتك الترحيبية.`,
      };
    }

    const cleanCode = normalizeReferralCodeInput(rawInput);
    if (!REFERRAL_CODE_REGEX.test(cleanCode)) {
      return {
        ok: false,
        message: 'صيغة كود الدعوة غير صحيحة — يجب أن يبدأ بـ SND متبوعاً بـ 6 أحرف أو أرقام (مثال: SND4F9K2M).',
      };
    }
    if (cleanCode === personalReferralCode) {
      return {
        ok: false,
        message: 'لا يمكنك استخدام كود الدعوة الخاص بك — شارك الكود مع زملائك ليكسب كل منكما النقاط.',
      };
    }

    setClaimingReferral(true);
    try {
      const codeSnap = await getDoc(doc(db, 'referralCodes', cleanCode));
      if (!codeSnap.exists()) {
        return {
          ok: false,
          message: 'كود الدعوة غير موجود — تأكد من صحة الكود مع زميلك.',
        };
      }
      const codeData = codeSnap.data() as ReferralCodeDoc;
      if (!codeData.ownerUid || codeData.ownerUid === userUid) {
        return {
          ok: false,
          message: 'لا يمكنك استخدام كود الدعوة الخاص بك.',
        };
      }

      const claimantName = (
        userProfile?.fullName?.trim() ||
        userDisplayName?.trim() ||
        'عميل سند'
      ).slice(0, 120);

      await setDoc(doc(db, 'referralClaims', userUid), {
        claimantUid: userUid,
        claimantName: claimantName.length >= 2 ? claimantName : 'عميل سند',
        referrerUid: codeData.ownerUid,
        referralCode: cleanCode,
        referrerBonusPoints: LOYALTY_CONFIG.referrerBonusPoints,
        claimantBonusPoints: LOYALTY_CONFIG.claimantBonusPoints,
        createdAt: serverTimestamp(),
      });

      return {
        ok: true,
        message: `مبروك! تمت إضافة +${LOYALTY_CONFIG.claimantBonusPoints} نقطة (بقيمة ${Math.floor(LOYALTY_CONFIG.claimantBonusPoints / LOYALTY_CONFIG.pointsPerRedeemEgp)} ج.م) إلى رصيدك، وتمت مكافأة زميلك ${codeData.ownerName || ''} بـ +${LOYALTY_CONFIG.referrerBonusPoints} نقطة.`,
      };
    } catch (err) {
      const errCode = (err as { code?: string } | null)?.code;
      if (errCode === 'permission-denied') {
        return {
          ok: false,
          message: 'تعذر تفعيل الكود — قد يكون تم تفعيله مسبقاً أو حسابك بحاجة لتأكيد البريد الإلكتروني/الموبايل.',
        };
      }
      handleFirestoreError(err, OperationType.CREATE, `referralClaims/${userUid}`);
      return {
        ok: false,
        message: 'حدث خطأ أثناء تفعيل كود الدعوة. يرجى المحاولة مرة أخرى.',
      };
    } finally {
      setClaimingReferral(false);
    }
  }

  return {
    loyaltySummary,
    personalReferralCode,
    myReferralClaim,
    referralsSent,
    claimingReferral,
    claimReferralCode,
  };
}
