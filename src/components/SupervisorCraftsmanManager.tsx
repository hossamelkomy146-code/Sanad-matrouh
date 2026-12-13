import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  MapPin,
  MessageCircle,
  PauseCircle,
  Phone,
  PlayCircle,
  Send,
  ShieldCheck,
  Star,
  UserCheck,
  Wrench,
  XCircle,
} from 'lucide-react';
import { doc, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  CRAFTSMAN_PROVIDER_STATUS_META,
  CRAFTSMAN_STATUS_META,
  CRAFTSMAN_TRADE_META,
  CraftsmanProvider,
  CraftsmanRequest,
  CraftsmanRequestStatus,
  calculateCraftsmanFees,
} from '../types';
import {
  buildCraftsmanDispatchWhatsAppMessage,
  buildWhatsAppUrl,
} from '../utils/whatsappMessages';
import { SanadCraftsmanStatusIndicator } from './SanadCraftsmanStatusIndicator';
import { IssuePhotosGallery } from './IssuePhotosPicker';

interface SupervisorCraftsmanManagerProps {
  currentUser: { uid: string; email: string; displayName: string };
  providers: CraftsmanProvider[];
  requests: CraftsmanRequest[];
}

export const SupervisorCraftsmanManager: React.FC<SupervisorCraftsmanManagerProps> = ({
  currentUser,
  providers,
  requests,
}) => {
  const [subTab, setSubTab] = useState<'requests' | 'providers'>('requests');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [providerDrafts, setProviderDrafts] = useState<Record<string, string>>({});
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [rejectDrafts, setRejectDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedWaId, setCopiedWaId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const approvedProviders = useMemo(
    () => providers.filter((p) => p.status === 'approved' && p.active),
    [providers]
  );

  const pendingRequestsCount = useMemo(
    () => requests.filter((r) => r.status === 'pending_review').length,
    [requests]
  );

  const pendingProvidersCount = useMemo(
    () => providers.filter((p) => p.status === 'pending').length,
    [providers]
  );

  const filteredRequests = useMemo(() => {
    if (statusFilter === 'all') return requests;
    return requests.filter((r) => r.status === statusFilter);
  }, [requests, statusFilter]);

  const handleQuoteOrAssign = async (
    req: CraftsmanRequest,
    mode: 'quote_customer' | 'assign_now'
  ) => {
    setFeedback(null);
    const rawPrice =
      priceDrafts[req.id] ?? (req.craftsmanNetPriceEgp > 0 ? String(req.craftsmanNetPriceEgp) : '');
    const parsedPrice = Math.round(Number(rawPrice) || 0);
    if (parsedPrice <= 0) {
      setFeedback({ type: 'error', text: 'يرجى إدخال صافي مستحق الصنايعي (رقم أكبر من صفر).' });
      return;
    }

    const chosenProviderId =
      providerDrafts[req.id] ?? req.assignedCraftsmanId ?? req.preferredCraftsmanId ?? '';
    const chosenProvider = approvedProviders.find((p) => p.id === chosenProviderId) || null;

    if (mode === 'assign_now' && !chosenProvider) {
      setFeedback({
        type: 'error',
        text: 'يرجى اختيار صنايعي معتمد قبل الضغط على «اعتماد وتكليف فوري».',
      });
      return;
    }

    const fees = calculateCraftsmanFees(parsedPrice);
    const supNote = (noteDrafts[req.id] ?? req.supervisorNote ?? '').trim().slice(0, 400);

    setBusyId(req.id);
    try {
      const nextStatus: CraftsmanRequestStatus = mode === 'assign_now' ? 'assigned' : 'quoted';
      const patch: Record<string, unknown> = {
        status: nextStatus,
        craftsmanNetPriceEgp: fees.craftsmanNetPriceEgp,
        appFeePercent: fees.appFeePercent,
        appFeeAmountEgp: fees.appFeeAmountEgp,
        customerTotalEgp: fees.customerTotalEgp,
        assignedCraftsmanId: chosenProvider ? chosenProvider.id : req.assignedCraftsmanId || '',
        assignedCraftsmanName: chosenProvider
          ? chosenProvider.craftsmanName
          : req.assignedCraftsmanName || '',
        assignedCraftsmanPhone: chosenProvider
          ? chosenProvider.craftsmanPhone
          : req.assignedCraftsmanPhone || '',
        assignedCraftsmanTradeLabel: chosenProvider
          ? CRAFTSMAN_TRADE_META[chosenProvider.primaryTrade]?.label || ''
          : req.assignedCraftsmanTradeLabel || '',
        handledByUid: currentUser.uid,
        handledByName: (currentUser.displayName || currentUser.email || 'المشرف').slice(0, 120),
        supervisorNote: supNote,
        supervisorSeen: true,
        craftsmanSeen: mode === 'assign_now' ? false : req.craftsmanSeen,
        customerNotified: false,
        updatedAt: serverTimestamp(),
      };
      if (mode === 'quote_customer') {
        patch.quotedAt = serverTimestamp();
      } else {
        if (!req.quotedAt) patch.quotedAt = serverTimestamp();
        patch.assignedAt = serverTimestamp();
      }

      await updateDoc(doc(db, 'craftsmanRequests', req.id), patch);
      setFeedback({
        type: 'success',
        text:
          mode === 'assign_now'
            ? `تم تأكيد وتكليف الطلب #${req.requestNumber} بنجاح. سيظهر للعميل الإجمالي (${fees.customerTotalEgp} ج.م) دون ذكر أي عمولة.`
            : `تم إرسال التسعيرة للعميل للطلب #${req.requestNumber} (${fees.customerTotalEgp} ج.م شامل العمولة المخفية تلقائياً).`,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `craftsmanRequests/${req.id}`);
      setFeedback({ type: 'error', text: 'تعذر حفظ التسعيرة / التكليف.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleSupervisorStatusChange = async (
    req: CraftsmanRequest,
    nextStatus: CraftsmanRequestStatus
  ) => {
    setBusyId(req.id);
    setFeedback(null);
    try {
      const patch: Record<string, unknown> = {
        status: nextStatus,
        supervisorSeen: true,
        customerNotified: false,
        updatedAt: serverTimestamp(),
      };
      if (nextStatus === 'on_the_way') patch.onTheWayAt = serverTimestamp();
      if (nextStatus === 'working') patch.workingAt = serverTimestamp();
      if (nextStatus === 'completed') patch.completedAt = serverTimestamp();
      if (nextStatus === 'cancelled') {
        patch.cancelledAt = serverTimestamp();
        patch.cancelledByRole = 'supervisor';
        patch.cancellationReason = (noteDrafts[req.id] || 'تم الإلغاء بواسطة الإشراف').slice(0, 250);
      }
      await updateDoc(doc(db, 'craftsmanRequests', req.id), patch);
      setFeedback({ type: 'success', text: `تم تحديث حالة الطلب #${req.requestNumber}.` });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `craftsmanRequests/${req.id}`);
      setFeedback({ type: 'error', text: 'تعذر تحديث الحالة.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleProviderDecision = async (
    provider: CraftsmanProvider,
    decision: 'approve' | 'reject' | 'suspend'
  ) => {
    setBusyId(provider.id);
    setFeedback(null);
    try {
      const batch = writeBatch(db);
      const provRef = doc(db, 'craftsmanProviders', provider.id);
      const dirRef = doc(db, 'craftsmanDirectory', provider.id);

      if (decision === 'approve') {
        batch.update(provRef, {
          status: 'approved',
          active: true,
          isAvailable: true,
          rejectionReason: '',
          approvedByUid: currentUser.uid,
          approvedByName: (currentUser.displayName || currentUser.email || 'المشرف').slice(0, 120),
          updatedAt: serverTimestamp(),
        });
        const avgRating =
          provider.ratingCount > 0
            ? Math.round((provider.ratingSum / provider.ratingCount) * 10) / 10
            : 5;
        batch.set(dirRef, {
          craftsmanUid: provider.id,
          craftsmanName: provider.craftsmanName,
          primaryTrade: provider.primaryTrade,
          skillsSummary: provider.skillsSummary,
          coverageArea: provider.coverageArea,
          yearsExperience: provider.yearsExperience || 0,
          isAvailable: true,
          active: true,
          ratingAvg: Math.max(0, Math.min(5, avgRating)),
          ratingCount: provider.ratingCount || 0,
          jobsCount: provider.jobsCount || 0,
          updatedAt: serverTimestamp(),
        });
      } else if (decision === 'reject') {
        const reason = (rejectDrafts[provider.id] || 'يرجى استكمال البيانات وإعادة التقديم').trim().slice(0, 250);
        batch.update(provRef, {
          status: 'rejected',
          active: false,
          isAvailable: false,
          rejectionReason: reason,
          approvedByUid: currentUser.uid,
          approvedByName: (currentUser.displayName || currentUser.email || 'المشرف').slice(0, 120),
          updatedAt: serverTimestamp(),
        });
        batch.delete(dirRef);
      } else {
        batch.update(provRef, {
          status: 'suspended',
          active: false,
          isAvailable: false,
          updatedAt: serverTimestamp(),
        });
        batch.delete(dirRef);
      }

      await batch.commit();
      setFeedback({
        type: 'success',
        text:
          decision === 'approve'
            ? `تم اعتماد وتفعيل الصنايعي «${provider.craftsmanName}» وإظهاره في دليل سند صنايعي.`
            : decision === 'reject'
              ? `تم رفض طلب «${provider.craftsmanName}».`
              : `تم إيقاف حساب «${provider.craftsmanName}» مؤقتاً.`,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `craftsmanProviders/${provider.id}`);
      setFeedback({ type: 'error', text: 'تعذر تحديث حالة الصنايعي.' });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5" dir="rtl">
      {/* Header & Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div>
          <h2 className="text-base sm:text-lg font-black text-[#13202C] flex items-center gap-2">
            <Wrench className="h-5 w-5 text-[#C86D24]" />
            <span>إدارة سند صنايعي (التسعير والتكليف + اعتماد الصنايعية)</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            أدخل صافي مستحق الصنايعي وسيضيف النظام تلقائياً 10% عمولة للتطبيق على إجمالي العميل بشكل غير
            مرئي (دون ذكرها للعميل).
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSubTab('requests')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition ${
              subTab === 'requests'
                ? 'bg-[#13202C] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <span>طلبات الصيانة ({requests.length})</span>
            {pendingRequestsCount > 0 && (
              <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] text-white">
                {pendingRequestsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSubTab('providers')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition ${
              subTab === 'providers'
                ? 'bg-emerald-700 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <span>الصنايعية المسجلون ({providers.length})</span>
            {pendingProvidersCount > 0 && (
              <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-[#13202C]">
                {pendingProvidersCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs font-bold ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-900'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* SUB-TAB 1: CRAFTSMAN REQUESTS */}
      {subTab === 'requests' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'all', label: `الكل (${requests.length})` },
              { id: 'pending_review', label: `جديد (${pendingRequestsCount})` },
              { id: 'quoted', label: 'بانتظار موافقة العميل' },
              { id: 'assigned', label: 'مؤكّد ومكلّف' },
              { id: 'on_the_way', label: 'في الطريق' },
              { id: 'working', label: 'جاري التنفيذ' },
              { id: 'completed', label: 'مكتمل' },
              { id: 'cancelled', label: 'ملغي' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-extrabold transition ${
                  statusFilter === f.id
                    ? 'bg-[#C86D24] text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {filteredRequests.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center text-xs font-bold text-slate-500">
              لا توجد طلبات في هذا التصنيف حالياً.
            </div>
          ) : (
            filteredRequests.map((req) => {
              const tradeMeta = CRAFTSMAN_TRADE_META[req.trade] || CRAFTSMAN_TRADE_META.general_handyman;
              const statusMeta = CRAFTSMAN_STATUS_META[req.status] || CRAFTSMAN_STATUS_META.pending_review;
              const draftPriceStr =
                priceDrafts[req.id] ??
                (req.craftsmanNetPriceEgp > 0 ? String(req.craftsmanNetPriceEgp) : '');
              const previewFees = calculateCraftsmanFees(Number(draftPriceStr) || 0);
              const selectedProvId =
                providerDrafts[req.id] ?? req.assignedCraftsmanId ?? req.preferredCraftsmanId ?? '';

              // Sort approved providers: matching trade & available first
              const sortedCandidates = [...approvedProviders].sort((a, b) => {
                const aMatch = a.primaryTrade === req.trade ? 1 : 0;
                const bMatch = b.primaryTrade === req.trade ? 1 : 0;
                if (aMatch !== bMatch) return bMatch - aMatch;
                if (a.isAvailable !== b.isAvailable) return a.isAvailable ? -1 : 1;
                return (b.jobsCount || 0) - (a.jobsCount || 0);
              });

              const targetProvider =
                approvedProviders.find((p) => p.id === selectedProvId) || null;
              const targetWaPhone =
                targetProvider?.craftsmanPhone || req.assignedCraftsmanPhone || '';
              const targetWaName =
                targetProvider?.craftsmanName || req.assignedCraftsmanName || 'الصنايعي';
              const targetNetPrice =
                previewFees.craftsmanNetPriceEgp > 0
                  ? previewFees.craftsmanNetPriceEgp
                  : req.craftsmanNetPriceEgp;
              const craftsmanWaMessage = targetWaPhone
                ? buildCraftsmanDispatchWhatsAppMessage({
                    request: req,
                    craftsmanName: targetWaName,
                    netPriceEgp: targetNetPrice,
                    supervisorNote: noteDrafts[req.id] ?? req.supervisorNote ?? '',
                  })
                : '';

              return (
                <div
                  key={req.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs space-y-3.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-black text-[#13202C]">
                          #{req.requestNumber}
                        </span>
                        <span className="rounded-lg bg-[#13202C] px-2 py-0.5 text-[11px] font-extrabold text-amber-300">
                          {tradeMeta.label}
                        </span>
                        {req.urgency === 'urgent' && (
                          <span className="rounded-lg bg-rose-100 px-2 py-0.5 text-[10px] font-extrabold text-rose-800">
                            عاجل اليوم
                          </span>
                        )}
                        <span
                          className={`rounded-lg border px-2 py-0.5 text-[10px] font-extrabold ${statusMeta.bgClass} ${statusMeta.textClass}`}
                        >
                          {statusMeta.label}
                        </span>
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs font-bold text-slate-800">
                        <span>العميل: {req.customerName}</span>
                        <a
                          href={`tel:${req.customerPhone}`}
                          className="inline-flex items-center gap-1 text-[#0F766E] hover:underline"
                          dir="ltr"
                        >
                          <Phone className="h-3 w-3" />
                          {req.customerPhone}
                        </a>
                      </div>

                      <p className="mt-1 text-xs font-semibold text-slate-700">
                        وصف العطل: {req.problemDescription}
                      </p>

                      <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-slate-500 font-semibold">
                        <span>
                          <MapPin className="inline h-3.5 w-3.5 ml-0.5" />
                          {req.areaLabel} — {req.detailedAddress}
                        </span>
                        <span>
                          <Calendar className="inline h-3.5 w-3.5 ml-0.5" />
                          {req.preferredDate} ({req.preferredTimeSlot})
                        </span>
                        {req.preferredCraftsmanName && (
                          <span className="text-teal-700 font-extrabold">
                            طلب العميل: {req.preferredCraftsmanName}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Supervisor-Only Internal Breakdown Summary (if already priced) */}
                    {req.customerTotalEgp > 0 && (
                      <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] space-y-0.5">
                        <div className="text-slate-600">
                          صافي الصنايعي:{' '}
                          <strong className="text-slate-900">
                            {req.craftsmanNetPriceEgp.toLocaleString('ar-EG')} ج.م
                          </strong>
                        </div>
                        <div className="text-amber-800">
                          عمولة التطبيق المخفية (10%):{' '}
                          <strong>+{req.appFeeAmountEgp.toLocaleString('ar-EG')} ج.م</strong>
                        </div>
                        <div className="text-emerald-800 font-extrabold border-t border-slate-200 pt-0.5">
                          الإجمالي المعروض للعميل:{' '}
                          {req.customerTotalEgp.toLocaleString('ar-EG')} ج.م
                        </div>
                      </div>
                    )}
                  </div>

                  <SanadCraftsmanStatusIndicator request={req} viewerRole="supervisor" compact />

                  {/* Customer Attached Issue Photos for Faster & Accurate Quoting */}
                  <IssuePhotosGallery
                    photos={req.issuePhotoUrls}
                    title="صور العطل المرفقة من العميل"
                    compact
                  />

                  {/* Quoting & Assignment Console (active until completed/cancelled) */}
                  {req.status !== 'completed' && req.status !== 'cancelled' && (
                    <div className="rounded-2xl border border-amber-200/80 bg-amber-50/40 p-3.5 space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[11px] font-extrabold text-[#13202C] mb-1">
                            صافي مستحق الصنايعي (ج.م)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={200000}
                            value={draftPriceStr}
                            onChange={(e) =>
                              setPriceDrafts((prev) => ({ ...prev, [req.id]: e.target.value }))
                            }
                            placeholder="مثال: 250"
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-extrabold"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-extrabold text-[#13202C] mb-1">
                            تعيين صنايعي معتمد
                          </label>
                          <select
                            value={selectedProvId}
                            onChange={(e) =>
                              setProviderDrafts((prev) => ({ ...prev, [req.id]: e.target.value }))
                            }
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold"
                          >
                            <option value="">-- اختر صنايعي --</option>
                            {sortedCandidates.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.isAvailable ? '🟢' : '⚪'} {p.craftsmanName} —{' '}
                                {CRAFTSMAN_TRADE_META[p.primaryTrade]?.shortLabel} ({p.coverageArea})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-extrabold text-[#13202C] mb-1">
                            ملاحظة للعميل / الصنايعي
                          </label>
                          <input
                            type="text"
                            maxLength={400}
                            value={noteDrafts[req.id] ?? req.supervisorNote ?? ''}
                            onChange={(e) =>
                              setNoteDrafts((prev) => ({ ...prev, [req.id]: e.target.value }))
                            }
                            placeholder="مثال: شامل المعاينة والمصنعية (بدون قطع غيار)..."
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
                          />
                        </div>
                      </div>

                      {/* Supervisor-Only Live Hidden 10% Preview */}
                      {previewFees.craftsmanNetPriceEgp > 0 && (
                        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-emerald-200 bg-white px-3 py-2 text-[11px]">
                          <span className="text-slate-700">
                            صافي الصنايعي (100%):{' '}
                            <strong>{previewFees.craftsmanNetPriceEgp.toLocaleString('ar-EG')} ج.م</strong>
                          </span>
                          <span className="text-amber-800">
                            عمولة التطبيق المخفية (10%):{' '}
                            <strong>+{previewFees.appFeeAmountEgp.toLocaleString('ar-EG')} ج.م</strong>
                          </span>
                          <span className="font-black text-emerald-800">
                            الإجمالي الذي يظهر للعميل فقط (دون ذكر العمولة):{' '}
                            {previewFees.customerTotalEgp.toLocaleString('ar-EG')} ج.م
                          </span>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={busyId === req.id}
                          onClick={() => handleQuoteOrAssign(req, 'quote_customer')}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-sky-700 disabled:opacity-60"
                        >
                          <Send className="h-3.5 w-3.5" />
                          <span>إرسال التسعيرة للعميل</span>
                        </button>

                        <button
                          type="button"
                          disabled={busyId === req.id}
                          onClick={() => handleQuoteOrAssign(req, 'assign_now')}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-emerald-700 disabled:opacity-60"
                        >
                          <UserCheck className="h-3.5 w-3.5" />
                          <span>تأكيد وتكليف الصنايعي فوراً</span>
                        </button>

                        {req.status === 'assigned' && (
                          <button
                            type="button"
                            disabled={busyId === req.id}
                            onClick={() => handleSupervisorStatusChange(req, 'on_the_way')}
                            className="rounded-xl bg-orange-600 px-3 py-2 text-xs font-extrabold text-white hover:bg-orange-700"
                          >
                            تحويل: في الطريق
                          </button>
                        )}
                        {(req.status === 'on_the_way' || req.status === 'assigned') && (
                          <button
                            type="button"
                            disabled={busyId === req.id}
                            onClick={() => handleSupervisorStatusChange(req, 'working')}
                            className="rounded-xl bg-teal-600 px-3 py-2 text-xs font-extrabold text-white hover:bg-teal-700"
                          >
                            تحويل: جاري التنفيذ
                          </button>
                        )}
                        {['assigned', 'on_the_way', 'working'].includes(req.status) && (
                          <button
                            type="button"
                            disabled={busyId === req.id}
                            onClick={() => handleSupervisorStatusChange(req, 'completed')}
                            className="rounded-xl bg-[#13202C] px-3 py-2 text-xs font-extrabold text-white hover:bg-[#1E3245]"
                          >
                            إنهاء كمكتمل
                          </button>
                        )}
                        {targetWaPhone && craftsmanWaMessage && (
                          <>
                            <a
                              href={buildWhatsAppUrl(targetWaPhone, craftsmanWaMessage)}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="إرسال تفاصيل الطلب والموقع وصافي أجر الصنايعي (100% بدون ذكر العمولة) على واتساب"
                              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-300 px-3 py-2 text-xs font-extrabold text-emerald-900 hover:bg-emerald-100 transition"
                            >
                              <MessageCircle className="h-3.5 w-3.5 text-emerald-700" />
                              <span>واتساب للصنايعي بالتفاصيل</span>
                            </a>
                            <button
                              type="button"
                              onClick={() => {
                                void navigator.clipboard?.writeText(craftsmanWaMessage).then(() => {
                                  setCopiedWaId(req.id);
                                  setTimeout(() => setCopiedWaId((prev) => (prev === req.id ? null : prev)), 2500);
                                });
                              }}
                              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                              {copiedWaId === req.id ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                                  <span className="text-emerald-700">تم النسخ</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" />
                                  <span>نسخ الرسالة</span>
                                </>
                              )}
                            </button>
                          </>
                        )}

                        <button
                          type="button"
                          disabled={busyId === req.id}
                          onClick={() => handleSupervisorStatusChange(req, 'cancelled')}
                          className="mr-auto rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-extrabold text-rose-700 hover:bg-rose-50"
                        >
                          إلغاء الطلب
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* SUB-TAB 2: REGISTERED CRAFTSMEN MANAGEMENT */}
      {subTab === 'providers' && (
        <div className="space-y-3">
          {providers.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center text-xs font-bold text-slate-500">
              لا يوجد صنايعية مسجلون حتى الآن.
            </div>
          ) : (
            providers.map((prov) => {
              const stMeta =
                CRAFTSMAN_PROVIDER_STATUS_META[prov.status] ||
                CRAFTSMAN_PROVIDER_STATUS_META.pending;
              const avgRating =
                prov.ratingCount > 0 ? (prov.ratingSum / prov.ratingCount).toFixed(1) : '5.0';

              return (
                <div
                  key={prov.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs flex flex-col gap-3 md:flex-row md:items-center md:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-black text-[#13202C]">
                        {prov.craftsmanName}
                      </span>
                      <span className="rounded-lg bg-[#13202C] px-2 py-0.5 text-[10px] font-extrabold text-amber-300">
                        {CRAFTSMAN_TRADE_META[prov.primaryTrade]?.label}
                      </span>
                      <span
                        className={`rounded-lg border px-2 py-0.5 text-[10px] font-extrabold ${stMeta.bgClass} ${stMeta.textClass}`}
                      >
                        {stMeta.label}
                      </span>
                      {prov.status === 'approved' && prov.active && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                            prov.isAvailable
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {prov.isAvailable ? 'متاح اليوم' : 'مشغول'}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-600">
                      <a href={`tel:${prov.craftsmanPhone}`} dir="ltr" className="font-bold text-[#0F766E]">
                        {prov.craftsmanPhone}
                      </a>
                      <span>المنطقة: {prov.coverageArea}</span>
                      <span>خبرة: {prov.yearsExperience} سنة</span>
                      <span className="inline-flex items-center gap-0.5 text-amber-700 font-bold">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                        {avgRating} ({prov.jobsCount || 0} مهمة)
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">{prov.skillsSummary}</p>
                    {prov.notes && (
                      <p className="text-[11px] text-slate-500">ملاحظات: {prov.notes}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {prov.status !== 'approved' && (
                      <button
                        type="button"
                        disabled={busyId === prov.id}
                        onClick={() => handleProviderDecision(prov, 'approve')}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-emerald-700"
                      >
                        <ShieldCheck className="h-4 w-4" />
                        <span>اعتماد وتفعيل</span>
                      </button>
                    )}

                    {prov.status === 'pending' && (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={rejectDrafts[prov.id] || ''}
                          onChange={(e) =>
                            setRejectDrafts((prev) => ({ ...prev, [prov.id]: e.target.value }))
                          }
                          placeholder="سبب الرفض..."
                          className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          disabled={busyId === prov.id}
                          onClick={() => handleProviderDecision(prov, 'reject')}
                          className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-2 text-xs font-extrabold text-white hover:bg-rose-700"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>رفض</span>
                        </button>
                      </div>
                    )}

                    {prov.status === 'approved' && prov.active && (
                      <button
                        type="button"
                        disabled={busyId === prov.id}
                        onClick={() => handleProviderDecision(prov, 'suspend')}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-extrabold text-slate-700 hover:bg-slate-100"
                      >
                        <PauseCircle className="h-3.5 w-3.5" />
                        <span>إيقاف مؤقت</span>
                      </button>
                    )}

                    {prov.status === 'suspended' && (
                      <button
                        type="button"
                        disabled={busyId === prov.id}
                        onClick={() => handleProviderDecision(prov, 'approve')}
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-extrabold text-white hover:bg-emerald-700"
                      >
                        <PlayCircle className="h-3.5 w-3.5" />
                        <span>إعادة التفعيل</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
