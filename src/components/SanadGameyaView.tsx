import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Calendar,
  CalendarDays,
  CheckCircle2,
  Clock,
  Coins,
  FileText,
  Lock,
  MapPin,
  Phone,
  ScrollText,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  User,
  Users,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  EmployeeVerificationStatus,
  GAMEYA_STATUS_META,
  GameyaStatus,
  GameyaSubscription,
  UserProfile,
} from '../types';
import { formatEGP } from '../utils/pricing';
import { calculateGameyaPayoutBreakdown } from '../utils/sanadFees';

interface SanadGameyaViewProps {
  userUid: string | null;
  userEmail: string | null;
  userDisplayName: string | null;
  userProfile: UserProfile | null;
  isVerifiedCustomer: boolean;
  isVerifiedEmployee: boolean;
  employeeVerificationStatus: EmployeeVerificationStatus | null;
  isSupervisor: boolean;
  initialTab?: 'join' | 'my_subscriptions' | 'manage';
  onGoToAuth: () => void;
  onGoToVerify: () => void;
  onGoToStore: () => void;
}

// Feature toggle: set to false whenever Sanad Gameya opens for customer subscriptions
const SANAD_GAMEYA_COMING_SOON = true;

const ARABIC_ORDINALS = [
  'الشهر الأول',
  'الشهر الثاني',
  'الشهر الثالث',
  'الشهر الرابع',
  'الشهر الخامس',
  'الشهر السادس',
  'الشهر السابع',
  'الشهر الثامن',
  'الشهر التاسع',
  'الشهر العاشر',
];

const QUICK_PAYOUT_DAYS = [1, 5, 10, 15, 20, 25];

const SUPERVISOR_STATUS_OPTIONS: GameyaStatus[] = [
  'pending',
  'approved',
  'paid_out',
  'cancelled',
];

function normalizeDigits(input: string): string {
  const arabicDigits = '٠١٢٣٤٥٦٧٨٩';
  const persianDigits = '۰۱۲۳۴۵۶۷۸۹';
  return input
    .replace(/[٠-٩]/g, (d) => String(arabicDigits.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String(persianDigits.indexOf(d)))
    .replace(/[\s\-()]/g, '');
}

function formatTimestampAr(ts: unknown): string {
  const date = (ts as { toDate?: () => Date } | null | undefined)?.toDate?.();
  if (!date) return 'الآن';
  return date.toLocaleString('ar-EG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function generateSubscriptionNumber(): string {
  const rand = Math.floor(100000 + Math.random() * 900000);
  return `GMY-${rand}`;
}

export function SanadGameyaView({
  userUid,
  userEmail,
  userDisplayName,
  userProfile,
  isVerifiedCustomer,
  isVerifiedEmployee,
  employeeVerificationStatus,
  isSupervisor,
  initialTab,
  onGoToAuth,
  onGoToVerify,
  onGoToStore,
}: SanadGameyaViewProps) {
  const [activeTab, setActiveTab] = useState<'join' | 'my_subscriptions' | 'manage'>(
    initialTab && (initialTab !== 'manage' || isSupervisor) ? initialTab : 'join'
  );

  useEffect(() => {
    if (!initialTab) return;
    if (initialTab === 'manage' && !isSupervisor) return;
    setActiveTab(initialTab);
  }, [initialTab, isSupervisor]);

  // Dynamic 10-month options starting from next calendar month
  const monthOptions = useMemo(() => {
    const now = new Date();
    const startYear = now.getFullYear();
    const startMonth = now.getMonth() + 1; // next month
    return Array.from({ length: 10 }, (_, idx) => {
      const slotNumber = idx + 1;
      const date = new Date(startYear, startMonth + idx, 1);
      const calendarLabel = date.toLocaleDateString('ar-EG', {
        month: 'long',
        year: 'numeric',
      });
      return {
        slotNumber,
        ordinal: ARABIC_ORDINALS[idx],
        calendarLabel,
        fullLabel: `${ARABIC_ORDINALS[idx]} (${calendarLabel})`,
      };
    });
  }, []);

  // Registration Form State
  const [shareAmount, setShareAmount] = useState<1000 | 2000>(1000);
  const [fullName, setFullName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [detailedAddress, setDetailedAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [vodafoneCashNumber, setVodafoneCashNumber] = useState('');
  const [vodafoneCashConfirmed, setVodafoneCashConfirmed] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [payoutMonthNumber, setPayoutMonthNumber] = useState<number>(1);
  const [preferredPayoutDay, setPreferredPayoutDay] = useState<number>(1);
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedSuccess, setSubmittedSuccess] = useState<{
    subscriptionNumber: string;
    shareAmount: 1000 | 2000;
    totalPayout: number;
    payoutMonthLabel: string;
    preferredPayoutDay: number;
    vodafoneCashNumber: string;
  } | null>(null);

  // Firestore Subscriptions State
  const [subscriptions, setSubscriptions] = useState<GameyaSubscription[]>([]);
  const [loadingSubs, setLoadingSubs] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  // Supervisor Search & Filter
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<GameyaStatus | 'all'>('all');

  // Pre-fill customer profile data once available
  useEffect(() => {
    if (userProfile) {
      setFullName((prev) => prev || userProfile.fullName || '');
      setCompanyName((prev) => prev || userProfile.companyName || '');
      setDetailedAddress((prev) => prev || userProfile.detailedAddress || '');
      setPhone((prev) => prev || userProfile.phone || '');
      setVodafoneCashNumber((prev) => {
        if (prev) return prev;
        const normalized = normalizeDigits(userProfile.phone || '');
        return /^01[0125][0-9]{8}$/.test(normalized) ? normalized : '';
      });
    } else if (userDisplayName) {
      setFullName((prev) => prev || userDisplayName);
    }
  }, [userProfile, userDisplayName]);

  // Real-time Firestore listener for own subscriptions (or all for Supervisors)
  useEffect(() => {
    if (!userUid || !isVerifiedCustomer) {
      setSubscriptions([]);
      setLoadingSubs(false);
      return;
    }

    setLoadingSubs(true);
    const q = isSupervisor
      ? query(collection(db, 'gameyaSubscriptions'))
      : query(collection(db, 'gameyaSubscriptions'), where('userId', '==', userUid));

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: GameyaSubscription[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<GameyaSubscription, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setSubscriptions(list);
        setLoadingSubs(false);
      },
      (err) => {
        setLoadingSubs(false);
        handleFirestoreError(err, OperationType.LIST, 'gameyaSubscriptions');
      }
    );

    return () => unsub();
  }, [userUid, isVerifiedCustomer, isSupervisor]);

  const mySubscriptions = useMemo(
    () => subscriptions.filter((sub) => sub.userId === userUid),
    [subscriptions, userUid]
  );

  const filteredAllSubscriptions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return subscriptions.filter((sub) => {
      if (statusFilter !== 'all' && sub.status !== statusFilter) return false;
      if (!q) return true;
      return (
        sub.subscriptionNumber.toLowerCase().includes(q) ||
        sub.fullName.toLowerCase().includes(q) ||
        sub.companyName.toLowerCase().includes(q) ||
        sub.vodafoneCashNumber.toLowerCase().includes(q) ||
        sub.payoutMonthLabel.toLowerCase().includes(q)
      );
    });
  }, [subscriptions, searchQuery, statusFilter]);

  const selectedMonthOption =
    monthOptions.find((m) => m.slotNumber === payoutMonthNumber) ?? monthOptions[0];
  const totalPayout = shareAmount * 10;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submittingRef.current || submitting) return;
    setFormError(null);

    if (SANAD_GAMEYA_COMING_SOON) {
      setFormError('خدمة سند جمعية متوقفة مؤقتاً وسيتم إطلاقها قريباً.');
      return;
    }

    if (!userUid || !isVerifiedCustomer) {
      setFormError('يرجى تسجيل الدخول بحساب مفعّل أولاً للاشتراك في سند جمعية.');
      return;
    }
    if (!isVerifiedEmployee) {
      setFormError('يرجى توثيق حسابك بالبطاقة الشخصية وكارنيه العمل أولاً للاشتراك في سند جمعية.');
      return;
    }

    const cleanName = fullName.trim().slice(0, 120);
    const cleanCompany = companyName.trim().slice(0, 140);
    const cleanAddress = detailedAddress.trim().slice(0, 400);
    const cleanPhone = normalizeDigits(phone.trim()).slice(0, 25);
    const cleanVodafone = normalizeDigits(vodafoneCashNumber.trim()).slice(0, 15);
    const cleanEmail = (userProfile?.email || userEmail || '').trim().slice(0, 160);
    const cleanNotes = notes.trim().slice(0, 400);

    if (cleanName.length < 2) {
      setFormError('يرجى إدخال الاسم بالكامل (حرفين على الأقل).');
      return;
    }
    if (cleanCompany.length < 2) {
      setFormError('يرجى إدخال اسم الشركة التابع لها.');
      return;
    }
    if (cleanAddress.length < 5) {
      setFormError('يرجى إدخال العنوان أو بيانات التواصل التفصيلية (5 أحرف على الأقل).');
      return;
    }
    if (cleanPhone.length < 8) {
      setFormError('يرجى إدخال رقم هاتف صحيح للتواصل.');
      return;
    }
    if (!/^01[0125][0-9]{8}$/.test(cleanVodafone)) {
      setFormError(
        'يرجى إدخال رقم محفظة فودافون كاش مصري صحيح مكوّن من 11 رقماً (مثال: 01012345678).'
      );
      return;
    }
    if (!vodafoneCashConfirmed) {
      setFormError(
        'يرجى تأكيد أن الرقم المدخل عليه محفظة فودافون كاش مفعّلة ليتم تحويل مبلغ الجمعية عليه.'
      );
      return;
    }
    if (!termsAccepted) {
      setFormError(
        'يرجى قراءة والموافقة على قواعد وشروط الاشتراك في سند جمعية لإتمام التسجيل.'
      );
      return;
    }

    const cleanDay = Math.min(28, Math.max(1, Math.round(preferredPayoutDay)));
    const subscriptionNumber = generateSubscriptionNumber();
    const feeBreakdown = calculateGameyaPayoutBreakdown(shareAmount, selectedMonthOption.slotNumber);

    submittingRef.current = true;
    setSubmitting(true);
    try {
      await addDoc(collection(db, 'gameyaSubscriptions'), {
        subscriptionNumber,
        userId: userUid,
        fullName: cleanName,
        companyName: cleanCompany,
        detailedAddress: cleanAddress,
        phone: cleanPhone,
        email: cleanEmail,
        vodafoneCashNumber: cleanVodafone,
        vodafoneCashConfirmed: true,
        shareAmount,
        durationMonths: 10,
        totalPayout: feeBreakdown.grossPayout,
        adminFeePercent: feeBreakdown.adminFeePercent,
        adminFeeAmount: feeBreakdown.adminFeeAmount,
        netPayoutAmount: feeBreakdown.netPayoutAmount,
        termsAccepted: true,
        payoutMonthNumber: selectedMonthOption.slotNumber,
        payoutMonthLabel: selectedMonthOption.fullLabel.slice(0, 80),
        preferredPayoutDay: cleanDay,
        notes: cleanNotes,
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setSubmittedSuccess({
        subscriptionNumber,
        shareAmount,
        totalPayout: feeBreakdown.grossPayout,
        payoutMonthLabel: selectedMonthOption.fullLabel,
        preferredPayoutDay: cleanDay,
        vodafoneCashNumber: cleanVodafone,
      });
      setNotes('');
      setTermsAccepted(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setFormError('تعذر تسجيل طلب الاشتراك حالياً. يرجى المحاولة مرة أخرى.');
      handleFirestoreError(err, OperationType.CREATE, 'gameyaSubscriptions');
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  async function handleUpdateStatus(subscriptionId: string, nextStatus: GameyaStatus) {
    setUpdatingId(subscriptionId);
    setActionMessage(null);
    const path = `gameyaSubscriptions/${subscriptionId}`;
    try {
      await updateDoc(doc(db, 'gameyaSubscriptions', subscriptionId), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      setActionMessage(`تم تحديث حالة الاشتراك إلى «${GAMEYA_STATUS_META[nextStatus].label}» بنجاح.`);
      window.setTimeout(() => setActionMessage(null), 4000);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Light-Toned Hero & Instructions Card */}
      <section className="bg-gradient-to-l from-amber-50 via-white to-emerald-50/70 border border-amber-200/80 rounded-2xl p-5 sm:p-7 space-y-5 shadow-2xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              {SANAD_GAMEYA_COMING_SOON && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-100 text-[#B45309] border border-amber-200 text-xs font-extrabold">
                  <Clock className="w-3.5 h-3.5" />
                  <span>قريباً على منصة سند</span>
                </span>
              )}
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/90 border border-amber-200 text-xs font-bold text-[#B45309]">
                <Coins className="w-3.5 h-3.5" />
                <span>سند جمعية · بإشراف شركة سند</span>
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#13202C] leading-snug">
              سند جمعية — جمعية تقبضها في اليوم اللي انت عايزه
            </h1>
            <p className="text-sm sm:text-base text-slate-700 leading-relaxed font-medium">
              {SANAD_GAMEYA_COMING_SOON ? (
                <>
                  خدمة <strong className="text-[#13202C]">سند جمعية</strong> قيد التجهيز وسيتم
                  إطلاقها قريباً — بسهم{' '}
                  <strong className="text-[#C86D24] font-extrabold">1,000 جنيه</strong> أو{' '}
                  <strong className="text-[#C86D24] font-extrabold">2,000 جنيه</strong> لمدة{' '}
                  <strong className="text-[#13202C]">10 شهور</strong> واستلام مباشر عبر{' '}
                  <strong className="text-rose-700">محفظة فودافون كاش</strong>.
                </>
              ) : (
                <>
                  ادخل بسهم{' '}
                  <strong className="text-[#C86D24] font-extrabold">1,000 جنيه</strong> أو{' '}
                  <strong className="text-[#C86D24] font-extrabold">2,000 جنيه</strong> لمدة{' '}
                  <strong className="text-[#13202C]">10 شهور</strong> واقبضها في الشهر اللي يريحك..
                  والتحويل المباشر على{' '}
                  <strong className="text-rose-700">محفظة فودافون كاش</strong> الخاصة بك!
                </>
              )}
            </p>
          </div>

          {SANAD_GAMEYA_COMING_SOON ? (
            <div className="lg:w-72 shrink-0 rounded-2xl bg-white/95 border border-amber-200 p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">حالة الخدمة</span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-100 text-[#B45309] text-xs font-extrabold">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>قريباً</span>
                </span>
              </div>
              <div className="h-px bg-slate-100" />
              <div className="space-y-2 text-xs text-slate-600">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#C86D24] shrink-0" />
                  <span>سهم 1,000 أو 2,000 ج.م لمدة 10 شهور</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#C86D24] shrink-0" />
                  <span>تختار شهر ويوم القبض بنفسك</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#C86D24] shrink-0" />
                  <span>تحويل مباشر عبر فودافون كاش</span>
                </div>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={onGoToStore}
              className="self-start px-4 py-2 text-xs font-semibold text-[#13202C] bg-white border border-slate-200 rounded-xl hover:border-[#C86D24] transition-colors whitespace-nowrap cursor-pointer"
            >
              العودة للمتجر
            </button>
          )}
        </div>

        {/* 3 Light Summary Highlights */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-white/95 border border-amber-200/70 rounded-xl p-4 flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-amber-100/80 text-[#C86D24] flex items-center justify-center shrink-0">
              <Coins className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-500">سهم 1,000 ج.م شهرياً</div>
              <div className="font-mono-nums text-lg font-extrabold text-[#13202C]">
                تقبض 10,000 ج.م
              </div>
              <div className="text-[11px] text-slate-500">المدة: 10 شهور</div>
            </div>
          </div>

          <div className="bg-white/95 border border-emerald-200/80 rounded-xl p-4 flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-emerald-100/80 text-emerald-700 flex items-center justify-center shrink-0">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-500">سهم 2,000 ج.م شهرياً</div>
              <div className="font-mono-nums text-lg font-extrabold text-[#13202C]">
                تقبض 20,000 ج.م
              </div>
              <div className="text-[11px] text-slate-500">المدة: 10 شهور</div>
            </div>
          </div>

          <div className="bg-white/95 border border-rose-200/80 rounded-xl p-4 flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-500">استلام المبلغ فوراً</div>
              <div className="text-sm font-extrabold text-[#13202C] mt-0.5">
                محفظة فودافون كاش
              </div>
              <div className="text-[11px] text-rose-700 font-semibold">
                تحويل مباشر في الشهر واليوم المختار
              </div>
            </div>
          </div>
        </div>

        {/* Clear Numbered Instructions Box */}
        <div className="bg-white border border-slate-200/90 rounded-xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[#13202C]">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>تعليمات وشروط الاشتراك في «سند جمعية»</span>
          </div>
          <ol className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs text-slate-700 leading-relaxed">
            <li className="flex items-start gap-2 bg-[#F8F9FA] rounded-lg p-3 border border-slate-100">
              <span className="w-5 h-5 rounded-full bg-amber-100 text-[#B45309] font-mono-nums font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                1
              </span>
              <span>
                اختر قيمة السهم المناسب لك: <strong>1,000 جنيه</strong> (إجمالي القبض 10,000 جنيه)
                أو <strong>2,000 جنيه</strong> (إجمالي القبض 20,000 جنيه) لمدة <strong>10 شهور</strong>.
              </span>
            </li>
            <li className="flex items-start gap-2 bg-[#F8F9FA] rounded-lg p-3 border border-slate-100">
              <span className="w-5 h-5 rounded-full bg-amber-100 text-[#B45309] font-mono-nums font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <span>
                أدخل <strong>اسمك بالكامل</strong>، بياناتك، و<strong>اسم الشركة التابع لها</strong>{' '}
                بدقة لسهولة التحقق والاعتماد.
              </span>
            </li>
            <li className="flex items-start gap-2 bg-[#F8F9FA] rounded-lg p-3 border border-slate-100">
              <span className="w-5 h-5 rounded-full bg-amber-100 text-[#B45309] font-mono-nums font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                3
              </span>
              <span>
                حدد <strong>ميعاد قبض الجمعية بالشهر</strong> (من الشهر الأول حتى العاشر) و
                <strong>اليوم المفضل لك</strong> داخل الشهر لتقبضها في الميعاد الذي يريحك.
              </span>
            </li>
            <li className="flex items-start gap-2 bg-rose-50/60 rounded-lg p-3 border border-rose-200/70">
              <span className="w-5 h-5 rounded-full bg-rose-100 text-rose-700 font-mono-nums font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                4
              </span>
              <span>
                <strong className="text-rose-800">شرط أساسي:</strong> الرقم الذي تدخله لتحويل
                الجمعية <strong>لازم يكون عليه محفظة فودافون كاش مفعّلة</strong> حتى يتم تحويل
                المبلغ عليه مباشرة في ميعاد قبضك.
              </span>
            </li>
          </ol>
        </div>
      </section>

      {/* Tabs Switcher */}
      {(!SANAD_GAMEYA_COMING_SOON || mySubscriptions.length > 0 || isSupervisor) && (
        <div className="flex flex-wrap items-center gap-2 bg-white border border-slate-200 rounded-xl p-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('join')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
              activeTab === 'join'
                ? 'bg-[#C86D24] text-white shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-[#13202C]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{SANAD_GAMEYA_COMING_SOON ? 'نبذة عن سند جمعية (قريباً)' : 'الاشتراك في سند جمعية'}</span>
          </button>

          {(!SANAD_GAMEYA_COMING_SOON || mySubscriptions.length > 0) && (
            <button
              type="button"
              onClick={() => setActiveTab('my_subscriptions')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                activeTab === 'my_subscriptions'
                  ? 'bg-[#C86D24] text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-[#13202C]'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>اشتراكاتي ({mySubscriptions.length})</span>
            </button>
          )}

          {isSupervisor && (
            <button
              type="button"
              onClick={() => setActiveTab('manage')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                activeTab === 'manage'
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>إدارة المشتركين ({subscriptions.length})</span>
            </button>
          )}
        </div>
      )}

      {actionMessage && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl px-4 py-3 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{actionMessage}</span>
        </div>
      )}

      {/* TAB 1: Join Form OR Locked Coming-Soon Preview */}
      {activeTab === 'join' && (
        <div className="space-y-5">
          {SANAD_GAMEYA_COMING_SOON ? (
            <section className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-7 space-y-5 shadow-2xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-50 text-[#C86D24] border border-amber-200 flex items-center justify-center shrink-0">
                    <Lock className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-display text-base font-bold text-[#13202C]">
                      نموذج الاشتراك في «سند جمعية» — قريباً
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      تم إيقاف استقبال طلبات الاشتراك مؤقتاً وجارٍ استكمال التجهيزات النهائية لإطلاق الخدمة قريباً
                    </p>
                  </div>
                </div>
                <span className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 text-[#B45309] border border-amber-200 text-xs font-extrabold">
                  <Clock className="w-3.5 h-3.5" />
                  <span>قريباً</span>
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 opacity-60 select-none pointer-events-none">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-600">
                    قيمة السهم الشهري (لمدة 10 شهور)
                  </label>
                  <input
                    type="text"
                    disabled
                    value=""
                    placeholder="1,000 ج.م أو 2,000 ج.م شهرياً"
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-400"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-600">
                    رقم محفظة فودافون كاش لاستلام الجمعية
                  </label>
                  <input
                    type="text"
                    disabled
                    value=""
                    dir="ltr"
                    placeholder="010XXXXXXXX"
                    className="w-full px-3.5 py-2.5 text-sm text-right bg-slate-50 border border-slate-200 rounded-xl text-slate-400"
                  />
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-2 text-xs font-bold text-[#13202C]">
                  <ScrollText className="w-4 h-4 text-[#C86D24] shrink-0" />
                  <span>يمكنك الاطلاع مسبقاً على قواعد وشروط الاشتراك في «سند جمعية»</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowTermsModal(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-amber-50 border border-amber-300 text-[#B45309] text-xs font-bold transition-colors cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>قراءة القواعد والشروط</span>
                </button>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  disabled
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-slate-100 text-slate-500 border border-slate-200 text-sm font-bold cursor-not-allowed"
                >
                  <Clock className="w-4 h-4" />
                  <span>قريباً — جاري تجهيز خدمة سند جمعية للإطلاق</span>
                </button>

                <button
                  type="button"
                  onClick={onGoToStore}
                  className="inline-flex items-center justify-center gap-1.5 px-5 py-3 rounded-xl bg-[#13202C] hover:bg-[#1E3142] text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  <span>العودة للتسوق في المتجر</span>
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
              </div>
            </section>
          ) : (
            <>
              {submittedSuccess && (
            <div className="bg-emerald-50/90 border border-emerald-300 rounded-2xl p-5 sm:p-6 space-y-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div className="space-y-1 min-w-0">
                  <h2 className="font-display text-lg font-bold text-emerald-950">
                    تم تسجيل اشتراكك في «سند جمعية» بنجاح!
                  </h2>
                  <p className="text-xs text-emerald-900 leading-relaxed">
                    رقم الاشتراك:{' '}
                    <strong className="font-mono-nums">{submittedSuccess.subscriptionNumber}</strong>{' '}
                    · قيمة السهم:{' '}
                    <strong className="font-mono-nums">
                      {formatEGP(submittedSuccess.shareAmount)} شهرياً
                    </strong>{' '}
                    · إجمالي القبض:{' '}
                    <strong className="font-mono-nums">
                      {formatEGP(submittedSuccess.totalPayout)}
                    </strong>
                  </p>
                  <p className="text-xs text-emerald-800">
                    ميعاد القبض المختار: <strong>{submittedSuccess.payoutMonthLabel}</strong> — يوم{' '}
                    <strong className="font-mono-nums">{submittedSuccess.preferredPayoutDay}</strong>{' '}
                    · التحويل على محفظة فودافون كاش:{' '}
                    <strong className="font-mono-nums" dir="ltr">
                      {submittedSuccess.vodafoneCashNumber}
                    </strong>
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('my_subscriptions')}
                  className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
                >
                  متابعة حالة اشتراكي
                </button>
                <button
                  type="button"
                  onClick={() => setSubmittedSuccess(null)}
                  className="px-4 py-2 bg-white border border-emerald-300 text-emerald-900 text-xs font-semibold rounded-lg hover:bg-emerald-100/60 transition-colors cursor-pointer"
                >
                  تسجيل سهم آخر
                </button>
              </div>
            </div>
          )}

          {!userUid || !isVerifiedCustomer ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-50 border border-amber-200 text-[#C86D24] flex items-center justify-center">
                <Wallet className="w-6 h-6" />
              </div>
              <h2 className="font-display text-lg font-bold text-[#13202C]">
                سجّل دخولك للاشتراك في سند جمعية
              </h2>
              <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
                لضمان توثيق بياناتك وميعاد قبضك ورقم محفظة فودافون كاش بأمان، يرجى تسجيل الدخول
                بحسابك المفعّل أولاً.
              </p>
              <button
                type="button"
                onClick={onGoToAuth}
                className="px-6 py-2.5 bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                الانتقال لتسجيل الدخول
              </button>
            </div>
          ) : !isVerifiedEmployee ? (
            <div className="bg-white border border-amber-200 rounded-2xl p-7 sm:p-8 text-center space-y-4 shadow-2xs">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-50 border border-amber-200 text-[#C86D24] flex items-center justify-center">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h2 className="font-display text-lg font-bold text-[#13202C]">
                {employeeVerificationStatus === 'pending'
                  ? 'طلب توثيق حسابك قيد المراجعة الآن'
                  : 'وثّق هويتك كموظف أولاً للاشتراك في سند جمعية'}
              </h2>
              <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
                {employeeVerificationStatus === 'pending'
                  ? 'تم استلام صورة البطاقة الشخصية وكارنيه العمل وجارٍ مراجعتها من إدارة شركة سند. فور الاعتماد ستتمكن من الاشتراك في سند جمعية مباشرة.'
                  : 'لحماية أموال المشتركين والتأكد من هوية كل موظف وعدم تكرار الحسابات، يتطلب الاشتراك في «سند جمعية» توثيق الحساب مرة واحدة فقط بصورة البطاقة الشخصية وكارنيه العمل.'}
              </p>
              <button
                type="button"
                onClick={onGoToVerify}
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>
                  {employeeVerificationStatus === 'pending'
                    ? 'متابعة حالة توثيق حسابي'
                    : 'الانتقال لتوثيق الحساب الآن'}
                </span>
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-7 space-y-6 shadow-2xs"
            >
              {/* Step 1: Share Amount Selector */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="font-display text-base font-bold text-[#13202C]">
                    1. اختر قيمة السهم (لمدة 10 شهور)
                  </label>
                  <span className="text-xs font-bold text-[#C86D24] font-mono-nums">
                    إجمالي القبض: {formatEGP(totalPayout)}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {([1000, 2000] as const).map((amount) => {
                    const active = shareAmount === amount;
                    return (
                      <button
                        key={amount}
                        type="button"
                        onClick={() => setShareAmount(amount)}
                        className={`p-4 rounded-xl border-2 text-right transition-all cursor-pointer flex items-center justify-between gap-3 ${
                          active
                            ? 'bg-amber-50/80 border-[#C86D24] shadow-xs'
                            : 'bg-[#F8F9FA] border-slate-200 hover:border-amber-300 hover:bg-white'
                        }`}
                      >
                        <div>
                          <div className="text-xs font-semibold text-slate-500">
                            {amount === 1000 ? 'سهم ألف جنيه' : 'سهم ألفين جنيه'}
                          </div>
                          <div className="font-mono-nums text-xl font-extrabold text-[#13202C] mt-0.5">
                            {formatEGP(amount)}{' '}
                            <span className="text-xs font-semibold text-slate-500">/ شهرياً</span>
                          </div>
                          <div className="text-xs font-bold text-emerald-700 mt-1">
                            تقبض {formatEGP(amount * 10)} (لمدة 10 شهور)
                          </div>
                        </div>
                        <div
                          className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 ${
                            active
                              ? 'border-[#C86D24] bg-[#C86D24] text-white'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {active && <CheckCircle2 className="w-4 h-4" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 2: Personal & Company Information */}
              <div className="space-y-4 pt-4 border-t border-slate-100">
                <h2 className="font-display text-base font-bold text-[#13202C]">
                  2. بيانات المشترك والشركة التابع لها
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="gameya-full-name"
                      className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1.5"
                    >
                      <User className="w-3.5 h-3.5 text-[#C86D24]" />
                      <span>الاسم بالكامل (رباعي) *</span>
                    </label>
                    <input
                      id="gameya-full-name"
                      type="text"
                      required
                      minLength={2}
                      maxLength={120}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="أدخل اسمك الرباعي كما هو موضح بالبطاقة"
                      className="w-full text-sm px-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24] focus:bg-white"
                    />
                    <p className="mt-1.5 text-[11px] font-semibold text-[#B45309] bg-amber-50 border border-amber-200/80 rounded-md px-2.5 py-1">
                      ملحوظة: يرجى إدخال الاسم رباعي كما هو موضح بالبطاقة
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="gameya-company"
                      className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1.5"
                    >
                      <Building2 className="w-3.5 h-3.5 text-[#C86D24]" />
                      <span>اسم الشركة التابع لها *</span>
                    </label>
                    <input
                      id="gameya-company"
                      type="text"
                      required
                      minLength={2}
                      maxLength={140}
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="مثال: شركة ... / مصنع ... / هيئة ..."
                      className="w-full text-sm px-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24] focus:bg-white"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="gameya-phone"
                      className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1.5"
                    >
                      <Phone className="w-3.5 h-3.5 text-[#C86D24]" />
                      <span>رقم الهاتف للتواصل *</span>
                    </label>
                    <input
                      id="gameya-phone"
                      type="tel"
                      required
                      maxLength={25}
                      dir="ltr"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="01012345678"
                      className="w-full text-sm text-right font-mono-nums px-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24] focus:bg-white"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="gameya-address"
                      className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1.5"
                    >
                      <MapPin className="w-3.5 h-3.5 text-[#C86D24]" />
                      <span>العنوان التفصيلي / بياناتك *</span>
                    </label>
                    <input
                      id="gameya-address"
                      type="text"
                      required
                      minLength={5}
                      maxLength={400}
                      value={detailedAddress}
                      onChange={(e) => setDetailedAddress(e.target.value)}
                      placeholder="المحافظة، المنطقة، الشارع أو مقر العمل"
                      className="w-full text-sm px-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24] focus:bg-white"
                    />
                  </div>
                </div>
              </div>

              {/* Step 3: Vodafone Cash Wallet Number */}
              <div className="space-y-3 pt-4 border-t border-slate-100">
                <h2 className="font-display text-base font-bold text-[#13202C]">
                  3. رقم محفظة فودافون كاش لاستلام مبلغ الجمعية
                </h2>

                <div className="bg-rose-50/70 border border-rose-200 rounded-xl p-4 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <Smartphone className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                    <div className="text-xs text-rose-950 leading-relaxed">
                      <strong>تنبيه مهم:</strong> الرقم الذي تدخله في هذه الخانة{' '}
                      <strong className="underline">
                        يجب أن يكون عليه محفظة فودافون كاش مفعّلة
                      </strong>{' '}
                      حتى يتم تحويل مبلغ الجمعية ({formatEGP(totalPayout)}) عليه مباشرة في ميعاد
                      القبض.
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="gameya-vfcash"
                      className="block text-xs font-bold text-[#13202C] mb-1.5"
                    >
                      رقم محفظة فودافون كاش (11 رقم) *
                    </label>
                    <input
                      id="gameya-vfcash"
                      type="tel"
                      required
                      maxLength={15}
                      dir="ltr"
                      value={vodafoneCashNumber}
                      onChange={(e) => setVodafoneCashNumber(e.target.value)}
                      placeholder="010XXXXXXXX"
                      className="w-full text-base font-bold text-right font-mono-nums px-4 py-2.5 bg-white border border-rose-300 rounded-xl focus:outline-none focus:border-rose-600"
                    />
                  </div>

                  <label className="flex items-start gap-2.5 cursor-pointer select-none pt-1">
                    <input
                      type="checkbox"
                      checked={vodafoneCashConfirmed}
                      onChange={(e) => setVodafoneCashConfirmed(e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-[#C86D24] rounded cursor-pointer shrink-0"
                    />
                    <span className="text-xs font-semibold text-[#13202C] leading-relaxed">
                      أؤكد أن الرقم المدخل أعلاه مُسجّل وعليه محفظة فودافون كاش مفعّلة لاستلام تحويل
                      مبلغ الجمعية.
                    </span>
                  </label>
                </div>
              </div>

              {/* Step 4: Payout Month & Preferred Day */}
              <div className="space-y-4 pt-4 border-t border-slate-100">
                <div>
                  <h2 className="font-display text-base font-bold text-[#13202C]">
                    4. اختر ميعاد قبض الجمعية بالشهر واليوم اللي يريحك
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    اختر الشهر المراد القبض فيه (من 10 شهور) واليوم المناسب لك داخل الشهر
                  </p>
                </div>

                {/* 10 Months Visual Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {monthOptions.map((opt) => {
                    const active = payoutMonthNumber === opt.slotNumber;
                    return (
                      <button
                        key={opt.slotNumber}
                        type="button"
                        onClick={() => setPayoutMonthNumber(opt.slotNumber)}
                        className={`p-3 rounded-xl border text-right transition-all cursor-pointer ${
                          active
                            ? 'bg-amber-50 border-[#C86D24] ring-1 ring-[#C86D24]/30'
                            : 'bg-[#F8F9FA] border-slate-200 hover:border-amber-300 hover:bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className={`text-[11px] font-bold ${
                              active ? 'text-[#C86D24]' : 'text-slate-500'
                            }`}
                          >
                            {opt.ordinal}
                          </span>
                          <Calendar
                            className={`w-3.5 h-3.5 ${
                              active ? 'text-[#C86D24]' : 'text-slate-400'
                            }`}
                          />
                        </div>
                        <div className="text-xs font-bold text-[#13202C] mt-1 truncate">
                          {opt.calendarLabel}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Preferred Day Selector */}
                <div className="bg-[#F8F9FA] border border-slate-200 rounded-xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="gameya-payout-day"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[#13202C]"
                    >
                      <CalendarDays className="w-4 h-4 text-[#C86D24]" />
                      <span>اليوم المفضّل لقبض الجمعية داخل الشهر المختار:</span>
                    </label>
                    <span className="text-xs font-bold text-[#C86D24]">
                      يوم {preferredPayoutDay} من {selectedMonthOption.calendarLabel}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {QUICK_PAYOUT_DAYS.map((day) => {
                      const active = preferredPayoutDay === day;
                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() => setPreferredPayoutDay(day)}
                          className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#C86D24] text-white border-[#C86D24]'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-[#C86D24]'
                          }`}
                        >
                          يوم {day}
                        </button>
                      );
                    })}

                    <div className="inline-flex items-center gap-1.5 mr-auto">
                      <span className="text-xs text-slate-500">أو اختر يوم آخر:</span>
                      <select
                        id="gameya-payout-day"
                        value={preferredPayoutDay}
                        onChange={(e) => setPreferredPayoutDay(Number(e.target.value))}
                        className="text-xs font-bold px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-[#13202C] focus:outline-none focus:border-[#C86D24] cursor-pointer"
                      >
                        {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
                          <option key={d} value={d}>
                            يوم {d}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              {/* Optional Notes */}
              <div>
                <label
                  htmlFor="gameya-notes"
                  className="block text-xs font-bold text-slate-700 mb-1.5"
                >
                  ملاحظات إضافية (اختياري)
                </label>
                <textarea
                  id="gameya-notes"
                  rows={2}
                  maxLength={400}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="أي تفاصيل إضافية حول موعد القبض أو التواصل..."
                  className="w-full text-sm px-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24] focus:bg-white resize-none"
                />
              </div>

              {/* Step 5: Mandatory Terms & Rules Agreement Box */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 text-xs font-bold text-[#13202C]">
                    <ScrollText className="w-4 h-4 text-[#C86D24] shrink-0" />
                    <span>قواعد وشروط الاشتراك في «سند جمعية» *</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowTermsModal(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-amber-50 border border-amber-300 text-[#B45309] text-xs font-bold transition-colors cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>قراءة قواعد وشروط الاشتراك</span>
                  </button>
                </div>

                <label className="flex items-start gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={termsAccepted}
                    onChange={(e) => setTermsAccepted(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[#C86D24] rounded cursor-pointer shrink-0"
                  />
                  <span className="text-xs font-semibold text-[#13202C] leading-relaxed">
                    أقر بأنني قرأت وأوافق على جميع{' '}
                    <button
                      type="button"
                      onClick={() => setShowTermsModal(true)}
                      className="text-[#C86D24] underline font-bold hover:text-[#AE5D1D] cursor-pointer"
                    >
                      قواعد وشروط الاشتراك في سند جمعية
                    </button>{' '}
                    المعتمدة من شركة سند، وأوافق عليها كشرط أساسي لإتمام الاشتراك.
                  </span>
                </label>
              </div>

              {formError && (
                <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl px-4 py-3 text-xs font-semibold flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Summary & Submit Bar */}
              <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-0.5 text-xs">
                  <div className="font-bold text-[#13202C]">
                    ملخص اشتراكك: سهم{' '}
                    <span className="font-mono-nums text-[#C86D24]">{formatEGP(shareAmount)}</span>{' '}
                    × 10 شهور ={' '}
                    <span className="font-mono-nums text-emerald-700 font-extrabold">
                      {formatEGP(totalPayout)}
                    </span>
                  </div>
                  <div className="text-slate-600">
                    ميعاد القبض: <strong>{selectedMonthOption.fullLabel}</strong> — يوم{' '}
                    <strong className="font-mono-nums">{preferredPayoutDay}</strong> عبر فودافون كاش
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-sm font-bold rounded-xl transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 shadow-xs"
                >
                  <Wallet className="w-4 h-4" />
                  <span>{submitting ? 'جاري تسجيل الاشتراك...' : 'تأكيد الاشتراك في سند جمعية'}</span>
                </button>
              </div>
            </form>
          )}
            </>
          )}
        </div>
      )}

      {/* TAB 2: Customer's Own Subscriptions */}
      {activeTab === 'my_subscriptions' && (
        <div className="space-y-4">
          {loadingSubs ? (
            <div className="h-40 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          ) : mySubscriptions.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
              <Coins className="w-9 h-9 mx-auto text-amber-400" />
              <h2 className="font-display text-lg font-bold text-[#13202C]">
                لا توجد اشتراكات مسجلة لك في سند جمعية حتى الآن
              </h2>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                اشترك الآن بسهم 1,000 جنيه أو 2,000 جنيه لمدة 10 شهور واختر الشهر واليوم اللي يريحك
                لقبض الجمعية على فودافون كاش.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('join')}
                className="px-5 py-2.5 bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                اشترك في سند جمعية الآن
              </button>
            </div>
          ) : (
            mySubscriptions.map((sub) => {
              const meta = GAMEYA_STATUS_META[sub.status];
              return (
                <article
                  key={sub.id}
                  className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs"
                >
                  <div className="px-5 py-3.5 bg-[#F8F9FA] border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono-nums text-sm font-extrabold text-[#13202C]">
                        اشتراك #{sub.subscriptionNumber}
                      </span>
                      <span
                        className={`text-xs font-bold px-2.5 py-0.5 rounded-md border ${meta.bgClass} ${meta.textClass}`}
                      >
                        {meta.label}
                      </span>
                      {sub.gameyaGroupName && (
                        <span className="text-xs font-bold px-2.5 py-0.5 rounded-md border bg-sky-50 text-sky-800 border-sky-200">
                          مجموعة: {sub.gameyaGroupName}
                        </span>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{formatTimestampAr(sub.createdAt)}</span>
                    </span>
                  </div>

                  <div className="p-5 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                    <div className="space-y-1.5">
                      <div className="text-slate-500">قيمة السهم وإجمالي القبض</div>
                      <div className="font-mono-nums text-base font-extrabold text-[#13202C]">
                        {formatEGP(sub.shareAmount)} / شهر · 10 شهور
                      </div>
                      <div className="font-mono-nums text-sm font-bold text-emerald-700">
                        إجمالي القبض: {formatEGP(sub.totalPayout)}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="text-slate-500">ميعاد القبض المختار</div>
                      <div className="font-bold text-[#13202C]">{sub.payoutMonthLabel}</div>
                      <div className="text-[#C86D24] font-semibold">
                        اليوم المفضّل: يوم {sub.preferredPayoutDay} من الشهر
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="text-slate-500">محفظة فودافون كاش والشركة</div>
                      <div className="font-mono-nums font-bold text-rose-700" dir="ltr">
                        {sub.vodafoneCashNumber}
                      </div>
                      <div className="text-slate-700 font-semibold">{sub.companyName}</div>
                    </div>
                  </div>

                  {sub.status === 'pending' && (
                    <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/60 flex justify-end">
                      <button
                        type="button"
                        disabled={updatingId === sub.id}
                        onClick={() => handleUpdateStatus(sub.id, 'cancelled')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-rose-700 bg-white border border-rose-200 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>{updatingId === sub.id ? 'جاري الإلغاء...' : 'إلغاء الطلب'}</span>
                      </button>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}

      {/* TAB 3: Supervisor / Owner Management Console */}
      {activeTab === 'manage' && isSupervisor && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث برقم الاشتراك، اسم المشترك، الشركة، رقم فودافون كاش، أو شهر القبض..."
                className="w-full text-sm pr-10 pl-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(['all', ...SUPERVISOR_STATUS_OPTIONS] as const).map((st) => {
                const active = statusFilter === st;
                const count =
                  st === 'all'
                    ? subscriptions.length
                    : subscriptions.filter((s) => s.status === st).length;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#C86D24] text-white border-[#C86D24]'
                        : 'bg-[#F8F9FA] text-slate-700 border-slate-200 hover:border-[#C86D24]'
                    }`}
                  >
                    {st === 'all' ? 'الكل' : GAMEYA_STATUS_META[st].label}{' '}
                    <span className="font-mono-nums opacity-85">({count})</span>
                  </button>
                );
              })}
            </div>
          </div>

          {filteredAllSubscriptions.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
              لا توجد طلبات اشتراك مطابقة حالياً.
            </div>
          ) : (
            filteredAllSubscriptions.map((sub) => {
              const meta = GAMEYA_STATUS_META[sub.status];
              const breakdown = calculateGameyaPayoutBreakdown(
                sub.shareAmount,
                sub.payoutMonthNumber
              );
              return (
                <article
                  key={sub.id}
                  className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-2xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-nums text-sm font-extrabold text-[#13202C]">
                          #{sub.subscriptionNumber}
                        </span>
                        <span className="text-sm font-bold text-[#13202C]">{sub.fullName}</span>
                        <span
                          className={`text-xs font-bold px-2 py-0.5 rounded-md border ${meta.bgClass} ${meta.textClass}`}
                        >
                          {meta.label}
                        </span>
                        {sub.gameyaGroupName && (
                          <span className="text-xs font-bold px-2 py-0.5 rounded-md border bg-sky-50 text-sky-800 border-sky-200">
                            مربوط بـ: {sub.gameyaGroupName}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 mt-1">
                        الشركة: <strong className="text-[#13202C]">{sub.companyName}</strong> ·
                        العنوان: {sub.detailedAddress}
                      </div>
                    </div>
                    <div className="text-left space-y-0.5">
                      <div className="font-mono-nums text-base font-extrabold text-emerald-700">
                        صافي التحويل: {formatEGP(breakdown.netPayoutAmount)}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono-nums">
                        إجمالي {formatEGP(breakdown.grossPayout)} · خصم إداري{' '}
                        <strong className="text-amber-800">
                          {breakdown.adminFeePercent}% (-{formatEGP(breakdown.adminFeeAmount)})
                        </strong>
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono-nums">
                        سهم {formatEGP(sub.shareAmount)} × 10 شهور
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-[#F8F9FA] rounded-xl p-3.5 border border-slate-100">
                    <div>
                      <span className="text-slate-500 block">فودافون كاش (للتحويل):</span>
                      <strong className="font-mono-nums text-rose-700 text-sm" dir="ltr">
                        {sub.vodafoneCashNumber}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">هاتف التواصل:</span>
                      <strong className="font-mono-nums text-[#13202C]" dir="ltr">
                        {sub.phone}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">ميعاد القبض المطلوب:</span>
                      <strong className="text-[#13202C]">
                        {sub.payoutMonthLabel} — يوم {sub.preferredPayoutDay}
                      </strong>
                    </div>
                  </div>

                  {sub.notes && (
                    <p className="text-xs text-slate-600 bg-amber-50/60 border border-amber-100 rounded-lg px-3 py-2">
                      <strong>ملاحظات المشترك:</strong> {sub.notes}
                    </p>
                  )}

                  {sub.status === 'pending' && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={updatingId === sub.id}
                        onClick={() => handleUpdateStatus(sub.id, 'approved')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>
                          {updatingId === sub.id
                            ? 'جاري الاعتماد...'
                            : 'الموافقة على دخول العميل في الجمعية'}
                        </span>
                      </button>
                      <button
                        type="button"
                        disabled={updatingId === sub.id}
                        onClick={() => handleUpdateStatus(sub.id, 'cancelled')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <XCircle className="w-4 h-4" />
                        <span>رفض / إلغاء</span>
                      </button>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100">
                    <span className="text-xs font-bold text-slate-600 ml-1">تحديث الحالة:</span>
                    {SUPERVISOR_STATUS_OPTIONS.map((st) => {
                      const active = sub.status === st;
                      return (
                        <button
                          key={st}
                          type="button"
                          disabled={updatingId === sub.id || active}
                          onClick={() => handleUpdateStatus(sub.id, st)}
                          className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer disabled:cursor-default ${
                            active
                              ? 'bg-[#13202C] text-white border-[#13202C]'
                              : 'bg-white text-[#13202C] border-slate-200 hover:border-[#C86D24] hover:text-[#C86D24]'
                          }`}
                        >
                          {GAMEYA_STATUS_META[st].label}
                        </button>
                      );
                    })}
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {/* Terms & Conditions Modal for Sanad Gameya (Discloses Admin Fee Tiers Inside Rules Box) */}
      {showTermsModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gameya-terms-title"
          onClick={() => setShowTermsModal(false)}
        >
          <div
            className="w-full max-w-xl bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-gradient-to-l from-amber-50 via-white to-emerald-50/60 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-100 text-[#B45309] border border-amber-200 flex items-center justify-center shrink-0">
                  <ScrollText className="w-5 h-5" />
                </div>
                <div>
                  <h2
                    id="gameya-terms-title"
                    className="font-display text-base font-extrabold text-[#13202C]"
                  >
                    قواعد وشروط الاشتراك في «سند جمعية»
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    شركة سند للتوريدات والتجارة الإلكترونية
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowTermsModal(false)}
                aria-label="إغلاق الشروط والقواعد"
                className="p-1.5 text-slate-400 hover:text-[#13202C] rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs text-slate-700 leading-relaxed">
              <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 space-y-2.5">
                <div className="font-display text-sm font-bold text-[#13202C]">
                  أولاً: المصاريف الإدارية المقررة حسب دور القبض
                </div>
                <p className="text-slate-700">
                  يُخصم من إجمالي مبلغ قبض الجمعية مصاريف إدارية وتنظيمية وفقاً للدور الذي يختاره
                  المشترك، ويتم تحويل <strong>صافي المبلغ بعد الخصم</strong> مباشرةً على محفظة
                  فودافون كاش المسجلة:
                </p>
                <ul className="space-y-2 pt-1">
                  <li className="flex items-start gap-2 bg-white border border-amber-200/80 rounded-lg p-2.5">
                    <span className="font-mono-nums font-extrabold text-[#B45309] bg-amber-100 px-2 py-0.5 rounded shrink-0">
                      8%
                    </span>
                    <span>
                      <strong>الأدوار المبكرة (الدور الأول أو الثاني أو الثالث):</strong> يتم خصم{' '}
                      <strong>8% مصاريف إدارية</strong> من إجمالي مبلغ القبض.
                    </span>
                  </li>
                  <li className="flex items-start gap-2 bg-white border border-amber-200/80 rounded-lg p-2.5">
                    <span className="font-mono-nums font-extrabold text-[#B45309] bg-amber-100 px-2 py-0.5 rounded shrink-0">
                      5%
                    </span>
                    <span>
                      <strong>الأدوار المتوسطة (الدور الرابع أو الخامس أو السادس):</strong> يتم خصم{' '}
                      <strong>5% مصاريف إدارية</strong> من إجمالي مبلغ القبض.
                    </span>
                  </li>
                  <li className="flex items-start gap-2 bg-white border border-emerald-200/80 rounded-lg p-2.5">
                    <span className="font-mono-nums font-extrabold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded shrink-0">
                      3%
                    </span>
                    <span>
                      <strong>الأدوار المتأخرة (من الدور السابع وحتى الدور العاشر):</strong> يتم خصم{' '}
                      <strong>3% مصاريف إدارية</strong> من إجمالي مبلغ القبض.
                    </span>
                  </li>
                </ul>
              </div>

              <div className="space-y-2">
                <div className="font-display text-sm font-bold text-[#13202C]">
                  ثانياً: الالتزام بالسداد والتحويل
                </div>
                <ol className="list-decimal pr-4 space-y-1.5 text-slate-700">
                  <li>
                    يلتزم المشترك بسداد قيمة السهم الشهري المختار (1,000 جنيه أو 2,000 جنيه) بانتظام
                    لمدة <strong>10 شهور كاملة</strong> دون انقطاع.
                  </li>
                  <li>
                    يتم تحويل صافي مبلغ القبض في الشهر واليوم المتفق عليهما على{' '}
                    <strong>محفظة فودافون كاش المفعّلة</strong> المسجلة في الطلب، ويتحمل المشترك
                    مسؤولية صحة الرقم المدخل.
                  </li>
                  <li>
                    يخضع كل طلب اشتراك لمراجعة المشرفين في شركة سند وربط العميل بالمجموعة المناسبة
                    قبل التفعيل النهائي.
                  </li>
                  <li>
                    تُعد الموافقة على هذه الشروط والقواعد شرطاً أساسياً ولازماً لإتمام الاشتراك في
                    «سند جمعية».
                  </li>
                </ol>
              </div>
            </div>

            <div className="px-5 py-3.5 bg-[#F8F9FA] border-t border-slate-200 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowTermsModal(false)}
                className="px-4 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                إغلاق
              </button>
              <button
                type="button"
                onClick={() => {
                  setTermsAccepted(true);
                  setShowTermsModal(false);
                  setFormError(null);
                }}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>أوافق على القواعد والشروط</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
