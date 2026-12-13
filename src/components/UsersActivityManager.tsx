import React, { useMemo, useState } from 'react';
import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  AlertTriangle,
  BadgeCheck,
  Ban,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  Crown,
  Eye,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  RotateCcw,
  Search,
  ShieldCheck,
  ShieldOff,
  ShoppingBag,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  DEFAULT_MONTHLY_CREDIT_LIMIT_EGP,
  emailToId,
  EmployeeVerification,
  GAMEYA_STATUS_META,
  GameyaSubscription,
  Order,
  ORDER_STATUS_META,
  PAYMENT_METHOD_LABELS,
  RETURN_REASON_LABELS,
  RETURN_STATUS_META,
  ReturnRequest,
  SITE_OWNER_EMAILS,
  Supervisor,
  SupportThread,
  UserAccountSuspensionStatus,
  UserProfile,
} from '../types';
import {
  calculateRevolvingCreditSummary,
  resolveEffectiveCreditLimit,
} from '../utils/creditLimit';
import { formatEGP } from '../utils/pricing';
import { timestampToMillis } from '../utils/deliverySla';

interface UsersActivityManagerProps {
  operatorUid: string;
  operatorName: string;
  isSiteOwner: boolean;
  users: UserProfile[];
  supervisors: Supervisor[];
  orders: Order[];
  employeeVerifications: EmployeeVerification[];
  returnRequests: ReturnRequest[];
  gameyaSubscriptions: GameyaSubscription[];
  supportThreads: SupportThread[];
}

type UserFilterKey =
  | 'all'
  | 'active'
  | 'verified'
  | 'pending_owner_confirmation'
  | 'suspended'
  | 'supervisors'
  | 'with_orders';

type UserSortKey = 'newest' | 'spend_desc' | 'orders_desc' | 'name_asc';

type ActivityModalTab = 'orders' | 'returns' | 'gameya' | 'support';

const CREDIT_LIMIT_PRESETS = [3000, 5000, 10000, 15000, 25000];

function formatDateTimeAr(ts: unknown): string {
  const ms = timestampToMillis(ts);
  if (!ms) return '—';
  try {
    return new Date(ms).toLocaleString('ar-EG', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

function getEffectiveAccountStatus(user: UserProfile): UserAccountSuspensionStatus {
  if (user.accountStatus === 'suspended') return 'suspended';
  if (user.accountStatus === 'pending_owner_confirmation') return 'pending_owner_confirmation';
  return 'active';
}

export function UsersActivityManager({
  operatorUid,
  operatorName,
  isSiteOwner,
  users,
  supervisors,
  orders,
  employeeVerifications,
  returnRequests,
  gameyaSubscriptions,
  supportThreads,
}: UsersActivityManagerProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterKey, setFilterKey] = useState<UserFilterKey>('all');
  const [sortKey, setSortKey] = useState<UserSortKey>('newest');
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [activityTab, setActivityTab] = useState<ActivityModalTab>('orders');

  // Controls inside User Detail Modal
  const [creditLimitInput, setCreditLimitInput] = useState<string>('5000');
  const [suspensionReasonInput, setSuspensionReasonInput] = useState<string>('');
  const [busyActionUid, setBusyActionUid] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Site Owner direct "Add Supervisor" mini-form
  const [showAddSupForm, setShowAddSupForm] = useState(false);
  const [newSupEmail, setNewSupEmail] = useState('');
  const [newSupName, setNewSupName] = useState('');
  const [addingSup, setAddingSup] = useState(false);

  const supervisorEmailIds = useMemo(() => {
    const set = new Set<string>();
    for (const sup of supervisors) {
      if (sup.id) set.add(sup.id);
      if (sup.email) set.add(emailToId(sup.email));
    }
    return set;
  }, [supervisors]);

  const ownerEmailSet = useMemo(
    () => new Set(SITE_OWNER_EMAILS.map((e) => e.toLowerCase())),
    []
  );

  const verificationByUid = useMemo(() => {
    const map = new Map<string, EmployeeVerification>();
    for (const v of employeeVerifications) {
      map.set(v.userId, v);
    }
    return map;
  }, [employeeVerifications]);

  const ordersByUid = useMemo(() => {
    const map = new Map<string, Order[]>();
    for (const o of orders) {
      const list = map.get(o.customerId) ?? [];
      list.push(o);
      map.set(o.customerId, list);
    }
    return map;
  }, [orders]);

  const returnsByUid = useMemo(() => {
    const map = new Map<string, ReturnRequest[]>();
    for (const r of returnRequests) {
      const list = map.get(r.customerId) ?? [];
      list.push(r);
      map.set(r.customerId, list);
    }
    return map;
  }, [returnRequests]);

  const gameyaByUid = useMemo(() => {
    const map = new Map<string, GameyaSubscription[]>();
    for (const g of gameyaSubscriptions) {
      const list = map.get(g.userId) ?? [];
      list.push(g);
      map.set(g.userId, list);
    }
    return map;
  }, [gameyaSubscriptions]);

  const threadsByUid = useMemo(() => {
    const map = new Map<string, SupportThread[]>();
    for (const t of supportThreads) {
      const list = map.get(t.customerId) ?? [];
      list.push(t);
      map.set(t.customerId, list);
    }
    return map;
  }, [supportThreads]);

  const enrichedUsers = useMemo(() => {
    return users.map((user) => {
      const userOrders = ordersByUid.get(user.uid) ?? [];
      const userReturns = returnsByUid.get(user.uid) ?? [];
      const userGameya = gameyaByUid.get(user.uid) ?? [];
      const userThreads = threadsByUid.get(user.uid) ?? [];
      const verification = verificationByUid.get(user.uid) ?? null;
      const emailLower = (user.email || '').trim().toLowerCase();
      const isTargetOwner = Boolean(emailLower && ownerEmailSet.has(emailLower));
      const isTargetSupervisor =
        isTargetOwner || Boolean(emailLower && supervisorEmailIds.has(emailToId(emailLower)));
      const accountStatus = getEffectiveAccountStatus(user);

      let totalSpend = 0;
      let latestActivityMs = timestampToMillis(user.updatedAt) || timestampToMillis(user.createdAt);
      for (const ord of userOrders) {
        if (ord.status !== 'cancelled') {
          totalSpend += Number(ord.finalTotal) || 0;
        }
        const t = timestampToMillis(ord.createdAt);
        if (t > latestActivityMs) latestActivityMs = t;
      }

      const resolvedLimit = resolveEffectiveCreditLimit(
        verification,
        DEFAULT_MONTHLY_CREDIT_LIMIT_EGP,
        user
      );
      const creditSummary = calculateRevolvingCreditSummary(
        userOrders,
        resolvedLimit.totalLimit
      );

      return {
        user,
        accountStatus,
        verification,
        isTargetOwner,
        isTargetSupervisor,
        userOrders,
        userReturns,
        userGameya,
        userThreads,
        totalSpend: Math.round(totalSpend * 100) / 100,
        latestActivityMs,
        resolvedLimit,
        creditSummary,
      };
    });
  }, [
    users,
    ordersByUid,
    returnsByUid,
    gameyaByUid,
    threadsByUid,
    verificationByUid,
    ownerEmailSet,
    supervisorEmailIds,
  ]);

  const stats = useMemo(() => {
    let activeCount = 0;
    let verifiedCount = 0;
    let pendingConfirmationCount = 0;
    let suspendedCount = 0;
    let supervisorsCount = 0;

    for (const row of enrichedUsers) {
      if (row.accountStatus === 'active') activeCount += 1;
      else if (row.accountStatus === 'pending_owner_confirmation') pendingConfirmationCount += 1;
      else if (row.accountStatus === 'suspended') suspendedCount += 1;
      if (row.verification?.status === 'verified') verifiedCount += 1;
      if (row.isTargetSupervisor) supervisorsCount += 1;
    }

    return {
      totalUsers: enrichedUsers.length,
      activeCount,
      verifiedCount,
      pendingConfirmationCount,
      suspendedCount,
      supervisorsCount,
    };
  }, [enrichedUsers]);

  const pendingOwnerReviews = useMemo(
    () => enrichedUsers.filter((row) => row.accountStatus === 'pending_owner_confirmation'),
    [enrichedUsers]
  );

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = enrichedUsers.filter((row) => {
      if (filterKey === 'active' && row.accountStatus !== 'active') return false;
      if (filterKey === 'verified' && row.verification?.status !== 'verified') return false;
      if (
        filterKey === 'pending_owner_confirmation' &&
        row.accountStatus !== 'pending_owner_confirmation'
      ) {
        return false;
      }
      if (filterKey === 'suspended' && row.accountStatus !== 'suspended') return false;
      if (filterKey === 'supervisors' && !row.isTargetSupervisor) return false;
      if (filterKey === 'with_orders' && row.userOrders.length === 0) return false;

      if (!q) return true;
      const haystack = [
        row.user.fullName,
        row.user.email,
        row.user.phone,
        row.user.companyName,
        row.user.detailedAddress,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortKey === 'spend_desc') return b.totalSpend - a.totalSpend;
      if (sortKey === 'orders_desc') return b.userOrders.length - a.userOrders.length;
      if (sortKey === 'name_asc') {
        return (a.user.fullName || '').localeCompare(b.user.fullName || '', 'ar');
      }
      return (
        (timestampToMillis(b.user.createdAt) || 0) -
        (timestampToMillis(a.user.createdAt) || 0)
      );
    });
    return sorted;
  }, [enrichedUsers, filterKey, searchQuery, sortKey]);

  const selectedEntry = useMemo(
    () => enrichedUsers.find((r) => r.user.uid === selectedUserId) ?? null,
    [enrichedUsers, selectedUserId]
  );

  function showTimedFeedback(type: 'success' | 'error', text: string) {
    setFeedback({ type, text });
    window.setTimeout(() => setFeedback(null), 5000);
  }

  function openUserDetail(entry: (typeof enrichedUsers)[number]) {
    setSelectedUserId(entry.user.uid);
    setActivityTab('orders');
    setCreditLimitInput(String(entry.resolvedLimit.totalLimit));
    setSuspensionReasonInput(entry.user.suspensionReason || '');
  }

  async function handleSaveUserCreditLimit(entry: (typeof enrichedUsers)[number]) {
    const parsed = Math.round(Number(creditLimitInput));
    if (!Number.isFinite(parsed) || parsed < 500 || parsed > 500000) {
      showTimedFeedback('error', 'يرجى إدخال حد ائتماني صحيح بين 500 و 500,000 ج.م.');
      return;
    }

    setBusyActionUid(entry.user.uid);
    try {
      await updateDoc(doc(db, 'users', entry.user.uid), {
        customCreditLimitEgp: parsed,
        updatedAt: serverTimestamp(),
      });

      // Keep employeeVerification in sync if the user has a verification record
      if (entry.verification && (isSiteOwner || !entry.verification.escalatedToOwner)) {
        try {
          await updateDoc(doc(db, 'employeeVerifications', entry.user.uid), {
            approvedCreditLimitEgp: parsed,
            reviewedBy: operatorUid,
            updatedAt: serverTimestamp(),
          });
        } catch {
          // Non-fatal if verification doc cannot be updated under current state
        }
      }

      showTimedFeedback(
        'success',
        `تم تحديث الحد الائتماني للمستخدم «${entry.user.fullName}» إلى ${formatEGP(parsed)} بنجاح ✓`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${entry.user.uid}`);
      showTimedFeedback('error', 'تعذر تحديث الحد الائتماني حالياً.');
    } finally {
      setBusyActionUid(null);
    }
  }

  async function handleSuspendUser(
    entry: (typeof enrichedUsers)[number],
    reasonRaw: string
  ) {
    if (entry.isTargetOwner) {
      showTimedFeedback('error', 'لا يمكن تعليق حساب مالك الموقع.');
      return;
    }
    const cleanReason =
      reasonRaw.trim().slice(0, 300) ||
      (isSiteOwner
        ? 'تم إيقاف الحساب بقرار من مالك الموقع'
        : 'تم تعليق الحساب مؤقتاً من قِبل المشرف بانتظار تأكيد المالك');

    setBusyActionUid(entry.user.uid);
    try {
      if (isSiteOwner) {
        await updateDoc(doc(db, 'users', entry.user.uid), {
          accountStatus: 'suspended',
          suspensionReason: cleanReason,
          suspendedByUid: operatorUid,
          suspendedByName: operatorName.slice(0, 120),
          suspendedByRole: 'owner',
          suspendedAt: serverTimestamp(),
          suspensionReviewedByUid: operatorUid,
          suspensionReviewedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showTimedFeedback(
          'success',
          `تم إيقاف حساب «${entry.user.fullName}» نهائياً بنجاح.`
        );
      } else {
        await updateDoc(doc(db, 'users', entry.user.uid), {
          accountStatus: 'pending_owner_confirmation',
          suspensionReason: cleanReason,
          suspendedByUid: operatorUid,
          suspendedByName: operatorName.slice(0, 120),
          suspendedByRole: 'supervisor',
          suspendedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showTimedFeedback(
          'success',
          `تم تقييد حساب «${entry.user.fullName}» وإرسال تنبيه فوري للمالك للتأكيد أو إلغاء التقييد ✓`
        );
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${entry.user.uid}`);
      showTimedFeedback('error', 'تعذر تنفيذ إجراء التعليق حالياً.');
    } finally {
      setBusyActionUid(null);
    }
  }

  async function handleOwnerSuspensionDecision(
    user: UserProfile,
    decision: 'confirm_suspend' | 'lift_restriction'
  ) {
    if (!isSiteOwner) return;
    setBusyActionUid(user.uid);
    try {
      if (decision === 'confirm_suspend') {
        await updateDoc(doc(db, 'users', user.uid), {
          accountStatus: 'suspended',
          suspensionReviewedByUid: operatorUid,
          suspensionReviewedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showTimedFeedback(
          'success',
          `تم تأكيد إيقاف حساب «${user.fullName}» بقرار المالك.`
        );
      } else {
        await updateDoc(doc(db, 'users', user.uid), {
          accountStatus: 'active',
          suspensionReason: '',
          suspensionReviewedByUid: operatorUid,
          suspensionReviewedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showTimedFeedback(
          'success',
          `تم إلغاء تقييد حساب «${user.fullName}» وإعادة تفعيله بالكامل ✓`
        );
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
      showTimedFeedback('error', 'تعذر حفظ قرار المالك حالياً.');
    } finally {
      setBusyActionUid(null);
    }
  }

  async function handleToggleSupervisorRole(entry: (typeof enrichedUsers)[number]) {
    if (!isSiteOwner) return;
    const cleanEmail = (entry.user.email || '').trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      showTimedFeedback('error', 'لا يمكن ترقية مستخدم بدون بريد إلكتروني موثّق.');
      return;
    }
    if (entry.isTargetOwner) {
      showTimedFeedback('error', 'هذا الحساب يملك صلاحية مالك الموقع بالفعل.');
      return;
    }

    const supId = emailToId(cleanEmail);
    setBusyActionUid(entry.user.uid);
    try {
      if (entry.isTargetSupervisor) {
        await deleteDoc(doc(db, 'supervisors', supId));
        showTimedFeedback(
          'success',
          `تم سحب صلاحية المشرف من «${entry.user.fullName}».`
        );
      } else {
        await setDoc(doc(db, 'supervisors', supId), {
          email: cleanEmail.slice(0, 160),
          name: (entry.user.fullName || 'مشرف سند').trim().slice(0, 120),
          addedBy: operatorUid,
          createdAt: serverTimestamp(),
        });
        showTimedFeedback(
          'success',
          `تمت ترقية «${entry.user.fullName}» إلى مشرف بنجاح ✓`
        );
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `supervisors/${supId}`);
      showTimedFeedback('error', 'تعذر تحديث صلاحية المشرف حالياً.');
    } finally {
      setBusyActionUid(null);
    }
  }

  async function handleAddDirectSupervisor(e: React.FormEvent) {
    e.preventDefault();
    if (!isSiteOwner) return;
    const cleanEmail = newSupEmail.trim().toLowerCase();
    const cleanName = newSupName.trim();
    if (cleanEmail.length < 5 || !cleanEmail.includes('@')) {
      showTimedFeedback('error', 'يرجى إدخال بريد إلكتروني صحيح للمشرف.');
      return;
    }
    if (cleanName.length < 2) {
      showTimedFeedback('error', 'يرجى إدخال اسم المشرف (حرفان على الأقل).');
      return;
    }

    const supId = emailToId(cleanEmail);
    setAddingSup(true);
    try {
      await setDoc(doc(db, 'supervisors', supId), {
        email: cleanEmail.slice(0, 160),
        name: cleanName.slice(0, 120),
        addedBy: operatorUid,
        createdAt: serverTimestamp(),
      });
      setNewSupEmail('');
      setNewSupName('');
      setShowAddSupForm(false);
      showTimedFeedback('success', `تمت إضافة المشرف «${cleanName}» بنجاح ✓`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `supervisors/${supId}`);
      showTimedFeedback('error', 'تعذر إضافة المشرف حالياً.');
    } finally {
      setAddingSup(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-bold flex items-center justify-between gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : 'bg-rose-50 border-rose-300 text-rose-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Pending Owner Confirmation Queue for Supervisor-Initiated Suspensions */}
      {pendingOwnerReviews.length > 0 && (
        <div className="rounded-2xl border-2 border-rose-300 bg-rose-50/90 p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-sm sm:text-base font-extrabold text-rose-950">
                  {isSiteOwner
                    ? `تنبيه للمالك: حسابات تم تقييدها من المشرفين وتنتظر قرارك (${pendingOwnerReviews.length})`
                    : `حسابات معلّقة بانتظار تأكيد المالك (${pendingOwnerReviews.length})`}
                </h3>
                <p className="text-[11px] text-rose-800">
                  {isSiteOwner
                    ? 'راجع سبب الإيقاف لكل حساب وأكّد الإيقاف أو ألغِ التقييد فوراً لإعادة تفعيل حساب المستخدم.'
                    : 'الحسابات التالية مقيّدة مؤقتاً وتم إرسال تنبيه فوري للمالك لاتخاذ القرار النهائي.'}
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            {pendingOwnerReviews.map((entry) => (
              <div
                key={entry.user.uid}
                className="bg-white rounded-xl border border-rose-200 p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-sm font-extrabold text-[#13202C]">
                      {entry.user.fullName}
                    </span>
                    <span className="text-[11px] font-mono-nums text-slate-600" dir="ltr">
                      {entry.user.phone}
                    </span>
                    <span className="text-[11px] text-slate-500">{entry.user.email}</span>
                  </div>
                  <div className="text-xs text-rose-900">
                    <strong>بواسطة المشرف:</strong> {entry.user.suspendedByName || 'مشرف سند'} ·{' '}
                    <strong>السبب:</strong> {entry.user.suspensionReason || 'بدون سبب محدد'}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    وقت التعليق: {formatDateTimeAr(entry.user.suspendedAt)}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openUserDetail(entry)}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#13202C] text-xs font-bold cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>مراجعة النشاط</span>
                  </button>
                  {isSiteOwner && (
                    <>
                      <button
                        type="button"
                        disabled={busyActionUid === entry.user.uid}
                        onClick={() =>
                          void handleOwnerSuspensionDecision(entry.user, 'confirm_suspend')
                        }
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                      >
                        <Ban className="w-3.5 h-3.5" />
                        <span>تأكيد إيقاف الحساب</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyActionUid === entry.user.uid}
                        onClick={() =>
                          void handleOwnerSuspensionDecision(entry.user, 'lift_restriction')
                        }
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>إلغاء التقييد وتفعيل الحساب</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Top KPI Cards (Total Users & Breakdown) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-[#13202C] text-white rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-amber-300 text-[11px] font-bold">
            <span>إجمالي المستخدمين</span>
            <Users className="w-4 h-4" />
          </div>
          <div className="font-mono-nums text-2xl sm:text-3xl font-extrabold mt-2">
            {stats.totalUsers}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-[11px] font-semibold text-slate-500">حسابات نشطة</div>
          <div className="font-mono-nums text-2xl font-extrabold text-emerald-700 mt-1.5">
            {stats.activeCount}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-[11px] font-semibold text-slate-500">موظفون موثّقون</div>
          <div className="font-mono-nums text-2xl font-extrabold text-[#13202C] mt-1.5">
            {stats.verifiedCount}
          </div>
        </div>

        <div
          className={`rounded-xl p-4 border ${
            stats.pendingConfirmationCount > 0
              ? 'bg-amber-50 border-amber-300'
              : 'bg-white border-slate-200'
          }`}
        >
          <div className="text-[11px] font-semibold text-amber-800">بانتظار تأكيد المالك</div>
          <div className="font-mono-nums text-2xl font-extrabold text-amber-700 mt-1.5">
            {stats.pendingConfirmationCount}
          </div>
        </div>

        <div
          className={`rounded-xl p-4 border ${
            stats.suspendedCount > 0 ? 'bg-rose-50 border-rose-200' : 'bg-white border-slate-200'
          }`}
        >
          <div className="text-[11px] font-semibold text-rose-700">حسابات موقوفة</div>
          <div className="font-mono-nums text-2xl font-extrabold text-rose-700 mt-1.5">
            {stats.suspendedCount}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-[11px] font-semibold text-slate-500">المشرفون والمالك</div>
          <div className="font-mono-nums text-2xl font-extrabold text-[#C86D24] mt-1.5">
            {stats.supervisorsCount}
          </div>
        </div>
      </div>

      {/* Site Owner Exclusive: Quick Add Supervisor Bar */}
      {isSiteOwner && (
        <div className="bg-white border border-amber-200 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Crown className="w-4 h-4 text-[#C86D24]" />
              <span className="font-display text-xs sm:text-sm font-extrabold text-[#13202C]">
                صلاحية المالك: ترقية مستخدم أو إضافة مشرف جديد
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowAddSupForm((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#13202C] hover:bg-[#1E3142] text-white text-xs font-bold cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5 text-[#F59E0B]" />
              <span>{showAddSupForm ? 'إخفاء النموذج' : 'إضافة مشرف بالبريد الإلكتروني'}</span>
            </button>
          </div>

          {showAddSupForm && (
            <form
              onSubmit={handleAddDirectSupervisor}
              className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-slate-100"
            >
              <input
                type="text"
                required
                value={newSupName}
                onChange={(e) => setNewSupName(e.target.value)}
                placeholder="اسم المشرف الجديد"
                maxLength={120}
                className="px-3 py-2 text-xs bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
              />
              <input
                type="email"
                required
                dir="ltr"
                value={newSupEmail}
                onChange={(e) => setNewSupEmail(e.target.value)}
                placeholder="supervisor@gmail.com"
                maxLength={160}
                className="px-3 py-2 text-xs bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
              />
              <button
                type="submit"
                disabled={addingSup}
                className="px-4 py-2 rounded-lg bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-extrabold disabled:opacity-50 cursor-pointer"
              >
                {addingSup ? 'جاري الإضافة...' : 'تأكيد إضافة المشرف ✓'}
              </button>
            </form>
          )}
        </div>
      )}

      {/* Search, Filters & Sort Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث باسم المستخدم، البريد الإلكتروني، رقم الهاتف، أو اسم الشركة..."
              className="w-full pr-9 pl-9 py-2.5 text-xs bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            value={sortKey}
            onChange={(e) => setSortKey(e.target.value as UserSortKey)}
            className="px-3 py-2.5 text-xs font-semibold bg-[#F8F9FA] border border-slate-200 rounded-lg text-[#13202C] focus:outline-none focus:border-[#C86D24] cursor-pointer"
          >
            <option value="newest">الترتيب: الأحدث تسجيلاً</option>
            <option value="spend_desc">الترتيب: الأعلى إنفاقاً</option>
            <option value="orders_desc">الترتيب: الأكثر طلبات</option>
            <option value="name_asc">الترتيب: الاسم (أ - ي)</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { key: 'all', label: `الكل (${stats.totalUsers})` },
              { key: 'active', label: `نشط (${stats.activeCount})` },
              { key: 'verified', label: `موثّق (${stats.verifiedCount})` },
              {
                key: 'pending_owner_confirmation',
                label: `بانتظار المالك (${stats.pendingConfirmationCount})`,
              },
              { key: 'suspended', label: `موقوف (${stats.suspendedCount})` },
              { key: 'supervisors', label: `المشرفون (${stats.supervisorsCount})` },
              { key: 'with_orders', label: 'لديهم طلبات' },
            ] as { key: UserFilterKey; label: string }[]
          ).map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilterKey(f.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                filterKey === f.key
                  ? 'bg-[#13202C] text-white'
                  : f.key === 'pending_owner_confirmation' && stats.pendingConfirmationCount > 0
                    ? 'bg-rose-100 text-rose-800 hover:bg-rose-200'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Users Directory Cards */}
      {filteredUsers.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
          لا توجد حسابات مطابقة لنتائج البحث أو الفلتر الحالي.
        </div>
      ) : (
        <div className="space-y-3">
          <div className="text-xs text-slate-500 font-semibold px-1">
            عرض <span className="font-mono-nums font-bold text-[#13202C]">{filteredUsers.length}</span>{' '}
            من أصل{' '}
            <span className="font-mono-nums font-bold text-[#13202C]">{stats.totalUsers}</span>{' '}
            مستخدم
          </div>

          {filteredUsers.map((entry) => {
            const { user, accountStatus, verification, isTargetOwner, isTargetSupervisor } = entry;
            return (
              <div
                key={user.uid}
                className={`bg-white border rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-colors ${
                  accountStatus === 'pending_owner_confirmation'
                    ? 'border-rose-300 ring-1 ring-rose-100'
                    : accountStatus === 'suspended'
                      ? 'border-rose-200 bg-rose-50/20'
                      : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-sm sm:text-base font-extrabold text-[#13202C]">
                      {user.fullName}
                    </span>

                    {isTargetOwner ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#13202C] text-[#F59E0B] text-[10px] font-bold">
                        <Crown className="w-3 h-3" />
                        <span>مالك الموقع</span>
                      </span>
                    ) : isTargetSupervisor ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 text-[#9A4E12] border border-amber-200 text-[10px] font-bold">
                        <ShieldCheck className="w-3 h-3" />
                        <span>مشرف</span>
                      </span>
                    ) : null}

                    {verification?.status === 'verified' && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
                        <BadgeCheck className="w-3 h-3" />
                        <span>موثّق</span>
                      </span>
                    )}

                    {accountStatus === 'active' ? (
                      <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                        نشط
                      </span>
                    ) : accountStatus === 'pending_owner_confirmation' ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-bold">
                        <Clock className="w-3 h-3" />
                        <span>مقيّد — بانتظار تأكيد المالك</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 border border-rose-300 text-[10px] font-bold">
                        <Ban className="w-3 h-3" />
                        <span>موقوف</span>
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5 text-slate-400" />
                      <span dir="ltr" className="font-mono-nums font-semibold text-[#13202C]">
                        {user.phone}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1 truncate max-w-[240px]">
                      <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{user.email}</span>
                    </span>
                    {user.companyName && (
                      <span className="inline-flex items-center gap-1">
                        <Building2 className="w-3.5 h-3.5 text-slate-400" />
                        <span>{user.companyName}</span>
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-[#13202C] font-semibold">
                      الحد الائتماني:{' '}
                      <strong className="font-mono-nums">
                        {formatEGP(entry.resolvedLimit.totalLimit)}
                      </strong>
                    </span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-[#13202C] font-semibold">
                      الطلبات:{' '}
                      <strong className="font-mono-nums">{entry.userOrders.length}</strong>
                    </span>
                    <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 font-semibold">
                      إجمالي المشتريات:{' '}
                      <strong className="font-mono-nums">{formatEGP(entry.totalSpend)}</strong>
                    </span>
                    {entry.userReturns.length > 0 && (
                      <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 font-semibold">
                        مرتجعات: <strong className="font-mono-nums">{entry.userReturns.length}</strong>
                      </span>
                    )}
                    {entry.userGameya.length > 0 && (
                      <span className="px-2 py-0.5 rounded bg-sky-50 text-sky-800 font-semibold">
                        جمعية: <strong className="font-mono-nums">{entry.userGameya.length}</strong>
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openUserDetail(entry)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#13202C] hover:bg-[#1E3142] text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5 text-[#F59E0B]" />
                    <span>النشاط والتحكم</span>
                  </button>

                  {isSiteOwner && !isTargetOwner && user.email && (
                    <button
                      type="button"
                      disabled={busyActionUid === user.uid}
                      onClick={() => void handleToggleSupervisorRole(entry)}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer disabled:opacity-50 ${
                        isTargetSupervisor
                          ? 'bg-rose-50 hover:bg-rose-100 text-rose-800 border-rose-200'
                          : 'bg-amber-50 hover:bg-amber-100 text-[#9A4E12] border-amber-300'
                      }`}
                    >
                      {isTargetSupervisor ? (
                        <>
                          <ShieldOff className="w-3.5 h-3.5" />
                          <span>سحب الإشراف</span>
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>ترقية لمشرف</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Full User Activity & Control Modal */}
      {selectedEntry && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
          onClick={() => setSelectedUserId(null)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-5 py-4 bg-[#13202C] text-white flex items-start justify-between gap-3 shrink-0">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-base sm:text-lg font-extrabold truncate">
                    {selectedEntry.user.fullName}
                  </h2>
                  {selectedEntry.accountStatus === 'active' ? (
                    <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[11px] font-bold">
                      حساب نشط
                    </span>
                  ) : selectedEntry.accountStatus === 'pending_owner_confirmation' ? (
                    <span className="px-2 py-0.5 rounded bg-rose-600 text-white text-[11px] font-bold">
                      مقيّد بانتظار تأكيد المالك
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded bg-rose-500/30 text-rose-200 text-[11px] font-bold">
                      حساب موقوف
                    </span>
                  )}
                  {selectedEntry.isTargetOwner ? (
                    <span className="px-2 py-0.5 rounded bg-[#C86D24] text-white text-[11px] font-bold">
                      مالك الموقع
                    </span>
                  ) : selectedEntry.isTargetSupervisor ? (
                    <span className="px-2 py-0.5 rounded bg-amber-500/25 text-amber-200 text-[11px] font-bold">
                      مشرف مفعّل
                    </span>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300">
                  <span dir="ltr" className="font-mono-nums">
                    {selectedEntry.user.phone}
                  </span>
                  <span>{selectedEntry.user.email}</span>
                  {selectedEntry.user.companyName && <span>• {selectedEntry.user.companyName}</span>}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedUserId(null)}
                aria-label="إغلاق ملف المستخدم"
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 overflow-y-auto space-y-5 flex-1">
              {/* Contact & Quick Activity Metrics */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div className="bg-[#F8F9FA] border border-slate-200 rounded-xl p-3">
                  <div className="text-[11px] text-slate-500">إجمالي الطلبات</div>
                  <div className="font-mono-nums text-lg font-extrabold text-[#13202C] mt-0.5">
                    {selectedEntry.userOrders.length}
                  </div>
                </div>
                <div className="bg-[#F8F9FA] border border-slate-200 rounded-xl p-3">
                  <div className="text-[11px] text-slate-500">إجمالي المشتريات</div>
                  <div className="font-mono-nums text-lg font-extrabold text-emerald-700 mt-0.5">
                    {formatEGP(selectedEntry.totalSpend)}
                  </div>
                </div>
                <div className="bg-[#F8F9FA] border border-slate-200 rounded-xl p-3">
                  <div className="text-[11px] text-slate-500">الرصيد المتاح حالياً</div>
                  <div className="font-mono-nums text-lg font-extrabold text-[#C86D24] mt-0.5">
                    {formatEGP(selectedEntry.creditSummary.availableCredit)}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    من أصل {formatEGP(selectedEntry.resolvedLimit.totalLimit)}
                  </div>
                </div>
                <div className="bg-[#F8F9FA] border border-slate-200 rounded-xl p-3">
                  <div className="text-[11px] text-slate-500">تاريخ الانضمام</div>
                  <div className="text-xs font-bold text-[#13202C] mt-1">
                    {formatDateTimeAr(selectedEntry.user.createdAt)}
                  </div>
                </div>
              </div>

              <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 flex items-start gap-2">
                <MapPin className="w-4 h-4 text-[#C86D24] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#13202C]">العنوان المسجل:</strong>{' '}
                  {selectedEntry.user.detailedAddress || '—'}
                </span>
              </div>

              {/* Management Controls Grid (Credit Limit + Account Suspension + Owner Role Promotion) */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* 1. Credit Limit Control */}
                <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-[#C86D24]" />
                    <h3 className="font-display text-xs sm:text-sm font-extrabold text-[#13202C]">
                      تغيير الحد الائتماني الشهري للمستخدم
                    </h3>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {CREDIT_LIMIT_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setCreditLimitInput(String(preset))}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold font-mono-nums cursor-pointer ${
                          Number(creditLimitInput) === preset
                            ? 'bg-[#13202C] text-white'
                            : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                        }`}
                      >
                        {preset.toLocaleString('en-US')} ج.م
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={500}
                      max={500000}
                      step={100}
                      value={creditLimitInput}
                      onChange={(e) => setCreditLimitInput(e.target.value)}
                      className="flex-1 px-3 py-2 text-xs font-mono-nums font-bold bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                    />
                    <button
                      type="button"
                      disabled={busyActionUid === selectedEntry.user.uid}
                      onClick={() => void handleSaveUserCreditLimit(selectedEntry)}
                      className="px-4 py-2 rounded-lg bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-extrabold whitespace-nowrap cursor-pointer disabled:opacity-50"
                    >
                      حفظ الحد
                    </button>
                  </div>
                </div>

                {/* 2. Account Suspension & Owner Confirmation Control */}
                <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Ban className="w-4 h-4 text-rose-600" />
                      <h3 className="font-display text-xs sm:text-sm font-extrabold text-[#13202C]">
                        التحكم في حالة الحساب والتعليق
                      </h3>
                    </div>
                  </div>

                  {selectedEntry.accountStatus === 'pending_owner_confirmation' && (
                    <div className="rounded-lg bg-rose-50 border border-rose-200 p-2.5 text-[11px] text-rose-900 space-y-1">
                      <div>
                        <strong>معلّق بواسطة:</strong>{' '}
                        {selectedEntry.user.suspendedByName || 'مشرف سند'}
                      </div>
                      <div>
                        <strong>السبب:</strong>{' '}
                        {selectedEntry.user.suspensionReason || 'بدون سبب محدد'}
                      </div>
                    </div>
                  )}

                  {selectedEntry.accountStatus === 'active' && !selectedEntry.isTargetOwner && (
                    <>
                      <input
                        type="text"
                        value={suspensionReasonInput}
                        onChange={(e) => setSuspensionReasonInput(e.target.value)}
                        maxLength={300}
                        placeholder="اكتب سبب تعليق / إيقاف الحساب..."
                        className="w-full px-3 py-2 text-xs bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-rose-500"
                      />
                      <button
                        type="button"
                        disabled={busyActionUid === selectedEntry.user.uid}
                        onClick={() =>
                          void handleSuspendUser(selectedEntry, suspensionReasonInput)
                        }
                        className="w-full py-2.5 px-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                      >
                        {isSiteOwner
                          ? 'إيقاف الحساب فوراً'
                          : 'تعليق الحساب وإرسال تنبيه للمالك للتأكيد'}
                      </button>
                    </>
                  )}

                  {selectedEntry.accountStatus === 'pending_owner_confirmation' &&
                    (isSiteOwner ? (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={busyActionUid === selectedEntry.user.uid}
                          onClick={() =>
                            void handleOwnerSuspensionDecision(
                              selectedEntry.user,
                              'confirm_suspend'
                            )
                          }
                          className="py-2.5 px-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                        >
                          تأكيد الإيقاف
                        </button>
                        <button
                          type="button"
                          disabled={busyActionUid === selectedEntry.user.uid}
                          onClick={() =>
                            void handleOwnerSuspensionDecision(
                              selectedEntry.user,
                              'lift_restriction'
                            )
                          }
                          className="py-2.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                        >
                          إلغاء التقييد وتفعيل الحساب
                        </button>
                      </div>
                    ) : (
                      <p className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                        تم إرسال تنبيه للمالك — بانتظار تأكيد الإيقاف أو إلغاء التقييد من قِبل المالك.
                      </p>
                    ))}

                  {selectedEntry.accountStatus === 'suspended' &&
                    (isSiteOwner ? (
                      <button
                        type="button"
                        disabled={busyActionUid === selectedEntry.user.uid}
                        onClick={() =>
                          void handleOwnerSuspensionDecision(
                            selectedEntry.user,
                            'lift_restriction'
                          )
                        }
                        className="w-full py-2.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                      >
                        إلغاء الإيقاف وإعادة تفعيل الحساب ✓
                      </button>
                    ) : (
                      <p className="text-[11px] font-semibold text-rose-800 bg-rose-50 border border-rose-200 rounded-lg p-2.5">
                        هذا الحساب موقوف بقرار المالك؛ إعادة التفعيل من صلاحية المالك فقط.
                      </p>
                    ))}
                </div>
              </div>

              {/* Owner-Only Supervisor Promotion Box inside Detail Modal */}
              {isSiteOwner && !selectedEntry.isTargetOwner && selectedEntry.user.email && (
                <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs text-[#13202C]">
                    <Crown className="w-4 h-4 text-[#C86D24] shrink-0" />
                    <span>
                      {selectedEntry.isTargetSupervisor
                        ? 'هذا المستخدم يمتلك صلاحية «مشرف» حالياً.'
                        : 'يمكنك ترقية هذا المستخدم مباشرة لصلاحية «مشرف» في لوحة التحكم.'}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={busyActionUid === selectedEntry.user.uid}
                    onClick={() => void handleToggleSupervisorRole(selectedEntry)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-extrabold cursor-pointer disabled:opacity-50 ${
                      selectedEntry.isTargetSupervisor
                        ? 'bg-rose-600 hover:bg-rose-700 text-white'
                        : 'bg-[#13202C] hover:bg-[#1E3142] text-white'
                    }`}
                  >
                    {selectedEntry.isTargetSupervisor
                      ? 'إلغاء صلاحية المشرف'
                      : 'ترقية المستخدم لمشرف ✓'}
                  </button>
                </div>
              )}

              {/* Activity Timeline Tabs */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg w-fit">
                  <button
                    type="button"
                    onClick={() => setActivityTab('orders')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold cursor-pointer ${
                      activityTab === 'orders'
                        ? 'bg-white text-[#13202C] shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>الطلبات ({selectedEntry.userOrders.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActivityTab('returns')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold cursor-pointer ${
                      activityTab === 'returns'
                        ? 'bg-white text-[#13202C] shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>المرتجعات ({selectedEntry.userReturns.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActivityTab('gameya')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold cursor-pointer ${
                      activityTab === 'gameya'
                        ? 'bg-white text-[#13202C] shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    <Wallet className="w-3.5 h-3.5" />
                    <span>جمعية سند ({selectedEntry.userGameya.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActivityTab('support')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold cursor-pointer ${
                      activityTab === 'support'
                        ? 'bg-white text-[#13202C] shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>الدعم والمحادثات ({selectedEntry.userThreads.length})</span>
                  </button>
                </div>

                {/* Orders Activity List */}
                {activityTab === 'orders' &&
                  (selectedEntry.userOrders.length === 0 ? (
                    <div className="text-center py-6 text-xs text-slate-500 bg-slate-50 rounded-xl border border-slate-200">
                      لم يقم هذا المستخدم بإنشاء أي طلبات حتى الآن.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {selectedEntry.userOrders.map((ord) => {
                        const st = ORDER_STATUS_META[ord.status];
                        return (
                          <div
                            key={ord.id}
                            className="rounded-xl border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs bg-white"
                          >
                            <div className="space-y-0.5 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono-nums font-extrabold text-[#13202C]">
                                  {ord.orderNumber}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded border text-[10px] font-bold ${st.bgClass} ${st.textClass}`}
                                >
                                  {st.label}
                                </span>
                                <span className="text-[11px] text-slate-500">
                                  {PAYMENT_METHOD_LABELS[ord.paymentMethod].label}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-600 truncate max-w-lg">
                                {ord.items.map((it) => `${it.name} ×${it.quantity}`).join(' • ')}
                              </div>
                              <div className="text-[10px] text-slate-400">
                                {formatDateTimeAr(ord.createdAt)}
                              </div>
                            </div>
                            <div className="font-mono-nums text-sm font-extrabold text-[#13202C]">
                              {formatEGP(ord.finalTotal)}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ))}

                {/* Returns Activity List */}
                {activityTab === 'returns' &&
                  (selectedEntry.userReturns.length === 0 ? (
                    <div className="text-center py-6 text-xs text-slate-500 bg-slate-50 rounded-xl border border-slate-200">
                      لا توجد طلبات استبدال أو استرجاع لهذا المستخدم.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {selectedEntry.userReturns.map((req) => {
                        const st = RETURN_STATUS_META[req.status];
                        return (
                          <div
                            key={req.id}
                            className="rounded-xl border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs bg-white"
                          >
                            <div className="space-y-0.5">
                              <div className="font-bold text-[#13202C]">
                                <span className="font-mono-nums text-[#C86D24]">
                                  {req.requestNumber}
                                </span>{' '}
                                · {req.requestType === 'exchange' ? 'استبدال' : 'استرجاع'} —{' '}
                                {req.itemNamesSummary}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                طلب: {req.orderNumber} · السبب: {RETURN_REASON_LABELS[req.reason]} ·{' '}
                                {formatDateTimeAr(req.createdAt)}
                              </div>
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded border text-[10px] font-bold ${st.bgClass} ${st.textClass}`}
                            >
                              {st.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  ))}

                {/* Gameya Activity List */}
                {activityTab === 'gameya' &&
                  (selectedEntry.userGameya.length === 0 ? (
                    <div className="text-center py-6 text-xs text-slate-500 bg-slate-50 rounded-xl border border-slate-200">
                      لا توجد اشتراكات في جمعية سند لهذا المستخدم.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {selectedEntry.userGameya.map((sub) => {
                        const st = GAMEYA_STATUS_META[sub.status];
                        return (
                          <div
                            key={sub.id}
                            className="rounded-xl border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs bg-white"
                          >
                            <div className="space-y-0.5">
                              <div className="font-bold text-[#13202C]">
                                <span className="font-mono-nums">{sub.subscriptionNumber}</span> ·
                                قسط شهري {formatEGP(sub.shareAmount)} · قبض{' '}
                                {sub.payoutMonthLabel}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                إجمالي القبض: {formatEGP(sub.totalPayout)} ·{' '}
                                {formatDateTimeAr(sub.createdAt)}
                              </div>
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded border text-[10px] font-bold ${st.bgClass} ${st.textClass}`}
                            >
                              {st.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  ))}

                {/* Support Threads Activity List */}
                {activityTab === 'support' &&
                  (selectedEntry.userThreads.length === 0 ? (
                    <div className="text-center py-6 text-xs text-slate-500 bg-slate-50 rounded-xl border border-slate-200">
                      لا توجد محادثات دعم فني لهذا المستخدم.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {selectedEntry.userThreads.map((th) => (
                        <div
                          key={th.id}
                          className="rounded-xl border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs bg-white"
                        >
                          <div className="space-y-0.5 min-w-0">
                            <div className="font-bold text-[#13202C]">
                              {th.channel === 'chat' ? 'محادثة مباشرة' : 'استفسار بريد'} —{' '}
                              <span className="font-normal text-slate-600">{th.lastMessage}</span>
                            </div>
                            <div className="text-[10px] text-slate-400">
                              آخر تحديث: {formatDateTimeAr(th.updatedAt)}
                            </div>
                          </div>
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold">
                            {th.status === 'open'
                              ? 'مفتوحة'
                              : th.status === 'replied'
                                ? 'تم الرد'
                                : 'مغلقة'}
                          </span>
                        </div>
                      ))}
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
