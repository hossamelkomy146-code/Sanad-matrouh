import React, { useMemo, useState } from 'react';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  AlertCircle,
  CheckCircle2,
  Coins,
  Link2,
  Plus,
  Search,
  UserPlus,
  XCircle,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  EmployeeVerification,
  GAMEYA_STATUS_META,
  GameyaStatus,
  GameyaSubscription,
} from '../types';
import { formatEGP } from '../utils/pricing';
import { calculateGameyaPayoutBreakdown } from '../utils/sanadFees';

interface SupervisorGameyaManagerProps {
  supervisorUid: string;
  subscriptions: GameyaSubscription[];
  verifiedEmployees: EmployeeVerification[];
}

const DEFAULT_GAMEYA_GROUPS = [
  'مجموعة سند 1 (سهم 1000 ج.م)',
  'مجموعة سند 2 (سهم 2000 ج.م)',
  'مجموعة سند 3 (الشركات)',
];

const STATUS_FILTERS: Array<GameyaStatus | 'all'> = [
  'all',
  'pending',
  'approved',
  'paid_out',
  'cancelled',
];

const PAYOUT_MONTH_LABELS: Record<number, string> = {
  1: 'الشهر الأول',
  2: 'الشهر الثاني',
  3: 'الشهر الثالث',
  4: 'الشهر الرابع',
  5: 'الشهر الخامس',
  6: 'الشهر السادس',
  7: 'الشهر السابع',
  8: 'الشهر الثامن',
  9: 'الشهر التاسع',
  10: 'الشهر العاشر',
};

function generateGameyaNumber(): string {
  const num = Math.floor(100000 + Math.random() * 900000);
  return `GM-${num}`;
}

export function SupervisorGameyaManager({
  supervisorUid,
  subscriptions,
  verifiedEmployees,
}: SupervisorGameyaManagerProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<GameyaStatus | 'all'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Per-subscription inline linking drafts (group name + payout month)
  const [groupDrafts, setGroupDrafts] = useState<Record<string, string>>({});
  const [monthDrafts, setMonthDrafts] = useState<Record<string, number>>({});

  // Manual Add & Link Customer Form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [selectedEmpUid, setSelectedEmpUid] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newCompany, setNewCompany] = useState('');
  const [newAddress, setNewAddress] = useState('تسجيل مباشر عبر إدارة شركة سند');
  const [newPhone, setNewPhone] = useState('');
  const [newVodafoneCash, setNewVodafoneCash] = useState('');
  const [newShareAmount, setNewShareAmount] = useState<1000 | 2000>(1000);
  const [newPayoutMonth, setNewPayoutMonth] = useState<number>(1);
  const [newPreferredDay, setNewPreferredDay] = useState<number>(5);
  const [newGroupName, setNewGroupName] = useState(DEFAULT_GAMEYA_GROUPS[0]);
  const [newNotes, setNewNotes] = useState('');
  const [creating, setCreating] = useState(false);

  // Dynamic list of active group names (existing + presets)
  const suggestedGroups = useMemo(() => {
    const set = new Set<string>(DEFAULT_GAMEYA_GROUPS);
    subscriptions.forEach((s) => {
      if (s.gameyaGroupName?.trim()) {
        set.add(s.gameyaGroupName.trim());
      }
    });
    return Array.from(set);
  }, [subscriptions]);

  const counts = useMemo(() => {
    return {
      pending: subscriptions.filter((s) => s.status === 'pending').length,
      approved: subscriptions.filter((s) => s.status === 'approved').length,
      paid_out: subscriptions.filter((s) => s.status === 'paid_out').length,
      cancelled: subscriptions.filter((s) => s.status === 'cancelled').length,
    };
  }, [subscriptions]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return subscriptions.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        s.subscriptionNumber.toLowerCase().includes(q) ||
        s.fullName.toLowerCase().includes(q) ||
        s.companyName.toLowerCase().includes(q) ||
        s.phone.includes(q) ||
        s.vodafoneCashNumber.includes(q) ||
        (s.gameyaGroupName || '').toLowerCase().includes(q)
      );
    });
  }, [subscriptions, searchQuery, statusFilter]);

  function handleSelectVerifiedEmployee(uid: string) {
    setSelectedEmpUid(uid);
    const emp = verifiedEmployees.find((e) => e.userId === uid);
    if (emp) {
      setNewFullName(emp.fullName);
      setNewCompany(emp.companyName);
      setNewPhone(emp.phone);
      if (/^01[0125][0-9]{8}$/.test(emp.phone)) {
        setNewVodafoneCash(emp.phone);
      }
    }
  }

  async function handleApproveAndLink(sub: GameyaSubscription, targetStatus: GameyaStatus) {
    setBusyId(sub.id);
    setFeedback(null);
    setErrorMsg(null);
    const groupValue = (groupDrafts[sub.id] ?? sub.gameyaGroupName ?? '').trim().slice(0, 120);
    const nextMonthNum = monthDrafts[sub.id] ?? sub.payoutMonthNumber;
    const nextMonthLabel =
      nextMonthNum !== sub.payoutMonthNumber
        ? PAYOUT_MONTH_LABELS[nextMonthNum] || `الشهر ${nextMonthNum}`
        : sub.payoutMonthLabel;
    const feeBreakdown = calculateGameyaPayoutBreakdown(sub.shareAmount, nextMonthNum);

    try {
      await updateDoc(doc(db, 'gameyaSubscriptions', sub.id), {
        status: targetStatus,
        gameyaGroupName: groupValue,
        linkedBySupervisor: supervisorUid,
        payoutMonthNumber: nextMonthNum,
        payoutMonthLabel: nextMonthLabel,
        adminFeePercent: feeBreakdown.adminFeePercent,
        adminFeeAmount: feeBreakdown.adminFeeAmount,
        netPayoutAmount: feeBreakdown.netPayoutAmount,
        updatedAt: serverTimestamp(),
      });
      setFeedback(
        targetStatus === 'approved'
          ? `تمت الموافقة وربط العميل «${sub.fullName}» في ${groupValue || 'سند جمعية'} بنجاح ✓`
          : `تم تحديث حالة اشتراك «${sub.fullName}» إلى «${GAMEYA_STATUS_META[targetStatus].label}».`
      );
    } catch (err) {
      setErrorMsg('تعذر حفظ التحديث حالياً. يرجى المحاولة مرة أخرى.');
      handleFirestoreError(err, OperationType.UPDATE, `gameyaSubscriptions/${sub.id}`);
    } finally {
      setBusyId(null);
    }
  }

  async function handleManualAddCustomer(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setFeedback(null);

    const cleanName = newFullName.trim();
    const cleanCompany = newCompany.trim();
    const cleanAddress = newAddress.trim();
    const cleanPhone = newPhone.trim();
    const cleanVf = newVodafoneCash.trim().replace(/\s+/g, '');
    const cleanGroup = newGroupName.trim().slice(0, 120);

    if (cleanName.length < 2) {
      setErrorMsg('يرجى إدخال اسم العميل.');
      return;
    }
    if (cleanCompany.length < 2) {
      setErrorMsg('يرجى إدخال اسم الشركة.');
      return;
    }
    if (cleanPhone.length < 8) {
      setErrorMsg('يرجى إدخال رقم تليفون صحيح.');
      return;
    }
    if (!/^01[0125][0-9]{8}$/.test(cleanVf)) {
      setErrorMsg('رقم محفظة فودافون كاش يجب أن يكون 11 رقماً يبدأ بـ 010 أو 011 أو 012 أو 015.');
      return;
    }
    if (!cleanGroup) {
      setErrorMsg('يرجى تحديد اسم أو رقم مجموعة سند جمعية لربط العميل بها.');
      return;
    }

    setCreating(true);
    const subId = `gam_${Date.now()}`;
    const subNum = generateGameyaNumber();
    const linkedUid = selectedEmpUid || supervisorUid;
    const feeBreakdown = calculateGameyaPayoutBreakdown(newShareAmount, newPayoutMonth);

    try {
      await setDoc(doc(db, 'gameyaSubscriptions', subId), {
        subscriptionNumber: subNum,
        userId: linkedUid,
        fullName: cleanName.slice(0, 120),
        companyName: cleanCompany.slice(0, 140),
        detailedAddress: (cleanAddress.length >= 5 ? cleanAddress : 'تسجيل مباشر عبر مشرف سند').slice(
          0,
          400
        ),
        phone: cleanPhone.slice(0, 25),
        email: '',
        vodafoneCashNumber: cleanVf,
        vodafoneCashConfirmed: true,
        shareAmount: newShareAmount,
        durationMonths: 10,
        totalPayout: feeBreakdown.grossPayout,
        adminFeePercent: feeBreakdown.adminFeePercent,
        adminFeeAmount: feeBreakdown.adminFeeAmount,
        netPayoutAmount: feeBreakdown.netPayoutAmount,
        termsAccepted: true,
        payoutMonthNumber: newPayoutMonth,
        payoutMonthLabel: PAYOUT_MONTH_LABELS[newPayoutMonth] || `الشهر ${newPayoutMonth}`,
        preferredPayoutDay: newPreferredDay,
        notes: newNotes.trim().slice(0, 400),
        gameyaGroupName: cleanGroup,
        linkedBySupervisor: supervisorUid,
        status: 'approved',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setFeedback(
        `تمت إضافة وربط العميل «${cleanName}» في «${cleanGroup}» (#${subNum}) واعتماده فوراً ✓`
      );
      setSelectedEmpUid('');
      setNewFullName('');
      setNewCompany('');
      setNewPhone('');
      setNewVodafoneCash('');
      setNewNotes('');
      setShowAddForm(false);
    } catch (err) {
      setErrorMsg('تعذر إضافة العميل للجمعية. تأكد من صحة البيانات المدخلة.');
      handleFirestoreError(err, OperationType.CREATE, `gameyaSubscriptions/${subId}`);
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header + Add/Link Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gradient-to-l from-amber-50/80 via-white to-emerald-50/50 border border-amber-200 rounded-2xl p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-100 border border-amber-200 text-[#C86D24] flex items-center justify-center shrink-0">
            <Coins className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-[#13202C]">
              إدارة طلبات «سند جمعية» وربط العملاء بالمجموعات
            </h2>
            <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
              راجع طلبات المشتركين، اربط كل عميل بمجموعة «سند جمعية» المناسبة واعتمد دخوله، أو أضف
              واربط عميلاً جديداً مباشرة في الجمعية.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-bold rounded-xl transition-colors whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
        >
          {showAddForm ? <XCircle className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
          <span>{showAddForm ? 'إغلاق نموذج الإضافة' : 'إضافة / ربط عميل في سند جمعية'}</span>
        </button>
      </div>

      {/* Collapsible Manual Add & Link Customer Form */}
      {showAddForm && (
        <form
          onSubmit={handleManualAddCustomer}
          className="bg-white border-2 border-amber-200 rounded-2xl p-5 space-y-4 shadow-xs"
        >
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
            <Plus className="w-4 h-4 text-[#C86D24]" />
            <h3 className="font-display text-sm font-bold text-[#13202C]">
              إضافة وربط عميل جديد في «سند جمعية» (اعتماد مباشر)
            </h3>
          </div>

          {/* Quick Pick from Verified Employees */}
          {verifiedEmployees.length > 0 && (
            <div className="bg-sky-50/70 border border-sky-200 rounded-xl p-3 space-y-1.5">
              <label className="block text-xs font-bold text-sky-900">
                اختر من الموظفين الموثّقين (لربط الاشتراك بحسابهم تلقائياً) أو أدخل البيانات يدوياً:
              </label>
              <select
                value={selectedEmpUid}
                onChange={(e) => handleSelectVerifiedEmployee(e.target.value)}
                className="w-full text-xs font-semibold px-3 py-2 bg-white border border-sky-200 rounded-lg text-[#13202C] focus:outline-none focus:border-[#C86D24]"
              >
                <option value="">— إدخال يدوي بدون ربط بحساب معين —</option>
                {verifiedEmployees.map((emp) => (
                  <option key={emp.userId} value={emp.userId}>
                    {emp.fullName} — {emp.companyName} ({emp.phone})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">اسم العميل *</label>
              <input
                type="text"
                required
                value={newFullName}
                onChange={(e) => setNewFullName(e.target.value)}
                placeholder="الاسم الرباعي للعميل"
                className="w-full text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">الشركة *</label>
              <input
                type="text"
                required
                value={newCompany}
                onChange={(e) => setNewCompany(e.target.value)}
                placeholder="اسم الشركة"
                className="w-full text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                رقم التليفون *
              </label>
              <input
                type="tel"
                required
                dir="ltr"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="01000000000"
                className="w-full text-xs text-right font-mono-nums px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                رقم محفظة فودافون كاش *
              </label>
              <input
                type="tel"
                required
                dir="ltr"
                maxLength={11}
                value={newVodafoneCash}
                onChange={(e) => setNewVodafoneCash(e.target.value.replace(/\D/g, '').slice(0, 11))}
                placeholder="010xxxxxxxx"
                className="w-full text-xs text-right font-mono-nums px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">قيمة السهم *</label>
              <select
                value={newShareAmount}
                onChange={(e) => setNewShareAmount(Number(e.target.value) as 1000 | 2000)}
                className="w-full text-xs font-semibold px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
              >
                <option value={1000}>1,000 ج.م / شهر (القبض 10,000 ج.م)</option>
                <option value={2000}>2,000 ج.م / شهر (القبض 20,000 ج.م)</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">شهر القبض</label>
                <select
                  value={newPayoutMonth}
                  onChange={(e) => setNewPayoutMonth(Number(e.target.value))}
                  className="w-full text-xs font-semibold px-2.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                >
                  {Array.from({ length: 10 }, (_, i) => i + 1).map((m) => (
                    <option key={m} value={m}>
                      {PAYOUT_MONTH_LABELS[m]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">يوم القبض</label>
                <select
                  value={newPreferredDay}
                  onChange={(e) => setNewPreferredDay(Number(e.target.value))}
                  className="w-full text-xs font-semibold px-2.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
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

          {/* Internal Supervisor Fee & Net Payout Preview */}
          {(() => {
            const preview = calculateGameyaPayoutBreakdown(newShareAmount, newPayoutMonth);
            return (
              <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-slate-700">
                  إجمالي القبض: <strong className="font-mono-nums">{formatEGP(preview.grossPayout)}</strong> ·
                  مصاريف إدارية حسب الدور ({preview.adminFeePercent}%):{' '}
                  <strong className="font-mono-nums text-amber-800">
                    -{formatEGP(preview.adminFeeAmount)}
                  </strong>
                </span>
                <span className="font-extrabold text-emerald-800 font-mono-nums">
                  صافي التحويل للعميل: {formatEGP(preview.netPayoutAmount)}
                </span>
              </div>
            );
          })()}

          {/* Group Linking Box */}
          <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3.5 space-y-2">
            <label className="flex items-center gap-1.5 text-xs font-bold text-amber-950">
              <Link2 className="w-3.5 h-3.5 text-[#C86D24]" />
              <span>اسم / رقم مجموعة «سند جمعية» المطلوب ربط العميل بها *</span>
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              placeholder="مثال: مجموعة سند 1 — بداية يناير"
              className="w-full text-xs px-3 py-2 bg-white border border-amber-300 rounded-lg focus:outline-none focus:border-[#C86D24]"
            />
            <div className="flex flex-wrap gap-1.5">
              {suggestedGroups.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setNewGroupName(g)}
                  className={`text-[11px] px-2.5 py-1 rounded-lg border transition-colors cursor-pointer ${
                    newGroupName === g
                      ? 'bg-[#C86D24] text-white border-[#C86D24]'
                      : 'bg-white text-slate-700 border-amber-200 hover:border-[#C86D24]'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">العنوان</label>
              <input
                type="text"
                value={newAddress}
                onChange={(e) => setNewAddress(e.target.value)}
                className="w-full text-xs px-3 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                ملاحظات (اختياري)
              </label>
              <input
                type="text"
                maxLength={400}
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                placeholder="مثال: تم تأكيد السهم الأول"
                className="w-full text-xs px-3 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center gap-1.5 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{creating ? 'جاري الإضافة والربط...' : 'إضافة وربط العميل في سند جمعية ✓'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Search & Filter */}
      <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث باسم العميل، الشركة، رقم الاشتراك، فودافون كاش، أو اسم مجموعة الجمعية..."
            className="w-full text-xs pr-9 pl-3 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {STATUS_FILTERS.map((st) => {
            const active = statusFilter === st;
            const count =
              st === 'all' ? subscriptions.length : counts[st as keyof typeof counts] ?? 0;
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

      {errorMsg && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl px-4 py-3 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {feedback && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl px-4 py-3 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Subscriptions List with Dedicated Linking Field */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-2">
          <Coins className="w-9 h-9 mx-auto text-slate-300" />
          <div className="font-display text-base font-bold text-[#13202C]">
            لا توجد طلبات اشتراك مطابقة حالياً
          </div>
          <p className="text-xs text-slate-500">
            عندما يملأ أي عميل طلب اشتراك في «سند جمعية» سيظهر هنا فوراً للموافقة وربطه بالمجموعة.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((sub) => {
            const meta = GAMEYA_STATUS_META[sub.status];
            const isBusy = busyId === sub.id;
            const currentGroupDraft =
              groupDrafts[sub.id] !== undefined
                ? groupDrafts[sub.id]
                : sub.gameyaGroupName || DEFAULT_GAMEYA_GROUPS[sub.shareAmount === 2000 ? 1 : 0];
            const currentMonthDraft = monthDrafts[sub.id] ?? sub.payoutMonthNumber;
            const breakdown = calculateGameyaPayoutBreakdown(sub.shareAmount, currentMonthDraft);

            return (
              <article
                key={sub.id}
                className={`bg-white border rounded-2xl p-5 space-y-4 shadow-2xs ${
                  sub.status === 'pending' ? 'border-amber-300 bg-amber-50/15' : 'border-slate-200'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-nums text-xs font-extrabold text-slate-500">
                        #{sub.subscriptionNumber}
                      </span>
                      <h3 className="font-display text-base font-bold text-[#13202C]">
                        {sub.fullName}
                      </h3>
                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-md border ${meta.bgClass} ${meta.textClass}`}
                      >
                        {meta.label}
                      </span>
                      {sub.gameyaGroupName && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-md bg-sky-50 text-sky-800 border border-sky-200">
                          <Link2 className="w-3 h-3" />
                          <span>{sub.gameyaGroupName}</span>
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                      الشركة: <strong className="text-[#13202C]">{sub.companyName}</strong> ·
                      الهاتف:{' '}
                      <strong className="font-mono-nums text-[#13202C]" dir="ltr">
                        {sub.phone}
                      </strong>{' '}
                      · فودافون كاش:{' '}
                      <strong className="font-mono-nums text-rose-700" dir="ltr">
                        {sub.vodafoneCashNumber}
                      </strong>
                    </div>
                  </div>

                  <div className="text-left space-y-0.5">
                    <div className="font-mono-nums text-base font-extrabold text-emerald-700">
                      صافي التحويل: {formatEGP(breakdown.netPayoutAmount)}
                    </div>
                    <div className="text-[11px] text-slate-600 font-mono-nums">
                      إجمالي {formatEGP(breakdown.grossPayout)} · خصم إداري{' '}
                      <strong className="text-amber-800">
                        {breakdown.adminFeePercent}% (-{formatEGP(breakdown.adminFeeAmount)})
                      </strong>
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono-nums">
                      سهم {formatEGP(sub.shareAmount)} × 10 شهور · يوم {sub.preferredPayoutDay}
                    </div>
                  </div>
                </div>

                {/* Dedicated Supervisor Linking Box ("خانة ربط العميل في سند جمعية") */}
                <div className="bg-amber-50/60 border border-amber-200 rounded-xl p-3.5 space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-950">
                    <Link2 className="w-4 h-4 text-[#C86D24]" />
                    <span>خانة ربط العميل بمجموعة «سند جمعية» وتحديد الدور:</span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                    <div className="md:col-span-2">
                      <input
                        type="text"
                        maxLength={120}
                        value={currentGroupDraft}
                        onChange={(e) =>
                          setGroupDrafts((prev) => ({ ...prev, [sub.id]: e.target.value }))
                        }
                        placeholder="اكتب اسم أو رقم مجموعة سند جمعية لربط العميل بها..."
                        className="w-full text-xs px-3 py-2 bg-white border border-amber-300 rounded-lg focus:outline-none focus:border-[#C86D24]"
                      />
                    </div>
                    <div>
                      <select
                        value={currentMonthDraft}
                        onChange={(e) =>
                          setMonthDrafts((prev) => ({
                            ...prev,
                            [sub.id]: Number(e.target.value),
                          }))
                        }
                        className="w-full text-xs font-semibold px-3 py-2 bg-white border border-amber-300 rounded-lg text-[#13202C] focus:outline-none focus:border-[#C86D24]"
                      >
                        {Array.from({ length: 10 }, (_, i) => i + 1).map((m) => (
                          <option key={m} value={m}>
                            دور القبض: {PAYOUT_MONTH_LABELS[m]}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Quick Group Chips */}
                  <div className="flex flex-wrap gap-1.5">
                    {suggestedGroups.map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() =>
                          setGroupDrafts((prev) => ({ ...prev, [sub.id]: g }))
                        }
                        className={`text-[11px] px-2.5 py-1 rounded-lg border transition-colors cursor-pointer ${
                          currentGroupDraft === g
                            ? 'bg-[#C86D24] text-white border-[#C86D24]'
                            : 'bg-white text-slate-700 border-amber-200 hover:border-[#C86D24]'
                        }`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {sub.status === 'pending' ? (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleApproveAndLink(sub, 'approved')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl disabled:opacity-50 transition-colors cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>
                            {isBusy ? 'جاري الاعتماد والربط...' : 'موافقة وربط العميل في الجمعية ✓'}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleApproveAndLink(sub, 'cancelled')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold rounded-xl disabled:opacity-50 transition-colors cursor-pointer"
                        >
                          <XCircle className="w-4 h-4" />
                          <span>رفض / إلغاء</span>
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleApproveAndLink(sub, sub.status)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#13202C] hover:bg-[#C86D24] text-white text-xs font-bold rounded-xl disabled:opacity-50 transition-colors cursor-pointer"
                        >
                          <Link2 className="w-3.5 h-3.5" />
                          <span>{isBusy ? 'جاري الحفظ...' : 'حفظ ربط المجموعة والدور'}</span>
                        </button>
                        {sub.status === 'approved' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleApproveAndLink(sub, 'paid_out')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold rounded-xl disabled:opacity-50 transition-colors cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>تأكيد تحويل القبض</span>
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
