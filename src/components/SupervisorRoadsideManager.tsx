import React, { useMemo, useState } from 'react';
import { deleteDoc, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  MapPin,
  MessageCircle,
  Phone,
  Send,
  ShieldAlert,
  ShieldCheck,
  Truck,
  XCircle,
} from 'lucide-react';
import { db } from '../lib/firebase';
import {
  calculateRoadsideFees,
  ROADSIDE_PROVIDER_TYPE_META,
  ROADSIDE_SERVICE_META,
  ROADSIDE_STATUS_META,
  RoadsideProvider,
  RoadsideRequest,
} from '../types';
import { haversineDistanceKm } from '../utils/matrouhGeo';
import {
  buildRoadsideDispatchWhatsAppMessage,
  buildWhatsAppUrl,
} from '../utils/whatsappMessages';
import { isInsideEgyptBounds } from './SanadRoadsideMap';
import { SanadRoadsideStatusIndicator } from './SanadRoadsideStatusIndicator';
import { IssuePhotosGallery } from './IssuePhotosPicker';

interface SupervisorRoadsideManagerProps {
  providers: RoadsideProvider[];
  requests: RoadsideRequest[];
  currentSupervisorUid: string;
  currentSupervisorName: string;
}

function normalizeEgyptPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('20')) return digits;
  if (digits.startsWith('0')) return `2${digits}`;
  return `20${digits}`;
}

export function SupervisorRoadsideManager({
  providers,
  requests,
  currentSupervisorUid,
  currentSupervisorName,
}: SupervisorRoadsideManagerProps) {
  const [subTab, setSubTab] = useState<'requests' | 'providers'>('requests');
  const [requestFilter, setRequestFilter] = useState<
    'all' | 'pending_dispatch' | 'quoted' | 'active' | 'completed' | 'cancelled'
  >('all');
  const [providerFilter, setProviderFilter] = useState<
    'all' | 'pending' | 'approved' | 'other'
  >('all');

  // Inline dispatch & pricing drafts keyed by requestId
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [unitDrafts, setUnitDrafts] = useState<Record<string, string>>({});
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [cancelReasonDrafts, setCancelReasonDrafts] = useState<Record<string, string>>({});
  const [rejectReasonDrafts, setRejectReasonDrafts] = useState<Record<string, string>>({});
  const [openCancelId, setOpenCancelId] = useState<string | null>(null);
  const [openRejectProviderId, setOpenRejectProviderId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedWaId, setCopiedWaId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const approvedProviders = useMemo(
    () => providers.filter((p) => p.status === 'approved' && p.active),
    [providers]
  );

  const stats = useMemo(() => {
    const pendingDispatch = requests.filter((r) => r.status === 'pending_dispatch').length;
    const activeOnRoad = requests.filter(
      (r) => r.status === 'dispatched' || r.status === 'arrived' || r.status === 'working'
    ).length;
    const onlineUnits = approvedProviders.filter((p) => p.isOnline).length;
    const pendingProviders = providers.filter((p) => p.status === 'pending').length;
    return { pendingDispatch, activeOnRoad, onlineUnits, pendingProviders };
  }, [requests, providers, approvedProviders]);

  const filteredRequests = useMemo(() => {
    return requests.filter((r) => {
      if (requestFilter === 'all') return true;
      if (requestFilter === 'pending_dispatch') return r.status === 'pending_dispatch';
      if (requestFilter === 'quoted') return r.status === 'quoted';
      if (requestFilter === 'active')
        return r.status === 'dispatched' || r.status === 'arrived' || r.status === 'working';
      if (requestFilter === 'completed') return r.status === 'completed';
      if (requestFilter === 'cancelled') return r.status === 'cancelled';
      return true;
    });
  }, [requests, requestFilter]);

  const filteredProviders = useMemo(() => {
    return providers.filter((p) => {
      if (providerFilter === 'all') return true;
      if (providerFilter === 'pending') return p.status === 'pending';
      if (providerFilter === 'approved') return p.status === 'approved' && p.active;
      return p.status === 'rejected' || p.status === 'suspended' || !p.active;
    });
  }, [providers, providerFilter]);

  const handleDispatchOrQuote = async (
    req: RoadsideRequest,
    mode: 'quote' | 'direct_dispatch'
  ) => {
    setBanner(null);
    const rawPrice = priceDrafts[req.id] ?? (req.providerNetPriceEgp > 0 ? String(req.providerNetPriceEgp) : '');
    const netPrice = Math.round(Number(rawPrice) || 0);
    if (netPrice <= 0) {
      setBanner({ type: 'error', text: 'يرجى إدخال صافي مستحق صاحب الونش / الفني (أكبر من 0 ج.م).' });
      return;
    }
    const chosenProviderId = unitDrafts[req.id] ?? req.assignedProviderId ?? '';
    const chosenProvider = approvedProviders.find((p) => p.id === chosenProviderId) ?? null;

    if (mode === 'direct_dispatch' && !chosenProvider) {
      setBanner({ type: 'error', text: 'يرجى اختيار وحدة إنقاذ معتمدة أولاً للتوجيه المباشر.' });
      return;
    }

    const fees = calculateRoadsideFees(netPrice);
    const supervisorNote = (noteDrafts[req.id] ?? req.supervisorNote ?? '').trim().slice(0, 400);

    setBusyId(req.id);
    try {
      const payload: Record<string, unknown> = {
        status: mode === 'quote' ? 'quoted' : 'dispatched',
        providerNetPriceEgp: fees.providerNetPriceEgp,
        appFeePercent: fees.appFeePercent,
        appFeeAmountEgp: fees.appFeeAmountEgp,
        customerTotalEgp: fees.customerTotalEgp,
        assignedProviderId: chosenProvider ? chosenProvider.id : req.assignedProviderId,
        assignedProviderName: chosenProvider ? chosenProvider.providerName : req.assignedProviderName,
        assignedProviderPhone: chosenProvider ? chosenProvider.providerPhone : req.assignedProviderPhone,
        assignedUnitInfo: chosenProvider
          ? `${ROADSIDE_PROVIDER_TYPE_META[chosenProvider.unitType]?.label ?? ''} — ${chosenProvider.vehicleModel} (${chosenProvider.plateNumber})`.slice(0, 180)
          : req.assignedUnitInfo,
        providerLat:
          chosenProvider && isInsideEgyptBounds(chosenProvider.lat, chosenProvider.lng)
            ? chosenProvider.lat
            : req.providerLat,
        providerLng:
          chosenProvider && isInsideEgyptBounds(chosenProvider.lat, chosenProvider.lng)
            ? chosenProvider.lng
            : req.providerLng,
        dispatchedByUid: currentSupervisorUid,
        dispatchedByName: currentSupervisorName.slice(0, 120),
        supervisorNote,
        supervisorSeen: true,
        providerSeen: mode === 'quote' ? true : false,
        customerNotified: false,
        updatedAt: serverTimestamp(),
      };
      if (mode === 'quote') {
        payload.quotedAt = serverTimestamp();
      } else {
        if (!req.quotedAt) payload.quotedAt = serverTimestamp();
        payload.dispatchedAt = serverTimestamp();
      }

      await updateDoc(doc(db, 'roadsideRequests', req.id), payload);
      setBanner({
        type: 'success',
        text:
          mode === 'quote'
            ? `تم إرسال التسعيرة للعميل (${fees.customerTotalEgp.toLocaleString('ar-EG')} ج.م إجمالي مدمج) بنجاح.`
            : `تم توجيه الوحدة (${chosenProvider?.providerName}) مباشرة للعميل بنجاح.`,
      });
    } catch {
      setBanner({ type: 'error', text: 'تعذر حفظ التسعيرة / التوجيه — تأكد من الصلاحيات وحاول مجدداً.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleSupervisorComplete = async (req: RoadsideRequest) => {
    setBusyId(req.id);
    try {
      await updateDoc(doc(db, 'roadsideRequests', req.id), {
        status: 'completed',
        supervisorSeen: true,
        customerNotified: false,
        completedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setBanner({ type: 'success', text: `تم تسجيل اكتمال البلاغ ${req.requestNumber} بنجاح.` });
    } catch {
      setBanner({ type: 'error', text: 'تعذر تحديث حالة البلاغ.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleSupervisorCancel = async (req: RoadsideRequest) => {
    setBusyId(req.id);
    try {
      await updateDoc(doc(db, 'roadsideRequests', req.id), {
        status: 'cancelled',
        cancellationReason: (
          cancelReasonDrafts[req.id]?.trim() || 'تم الإلغاء من قِبل غرفة عمليات الإشراف'
        ).slice(0, 250),
        cancelledByRole: 'supervisor',
        supervisorSeen: true,
        customerNotified: false,
        cancelledAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setOpenCancelId(null);
      setBanner({ type: 'success', text: `تم إلغاء البلاغ ${req.requestNumber}.` });
    } catch {
      setBanner({ type: 'error', text: 'تعذر إلغاء البلاغ.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleApproveProvider = async (p: RoadsideProvider) => {
    setBusyId(p.id);
    try {
      await updateDoc(doc(db, 'roadsideProviders', p.id), {
        status: 'approved',
        active: true,
        rejectionReason: '',
        approvedByUid: currentSupervisorUid,
        approvedByName: currentSupervisorName.slice(0, 120),
        updatedAt: serverTimestamp(),
      });
      setBanner({ type: 'success', text: `تم اعتماد وحدة الإنقاذ (${p.providerName}) بنجاح.` });
    } catch {
      setBanner({ type: 'error', text: 'تعذر اعتماد وحدة الإنقاذ.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleRejectOrSuspendProvider = async (
    p: RoadsideProvider,
    targetStatus: 'rejected' | 'suspended'
  ) => {
    setBusyId(p.id);
    try {
      await Promise.all([
        updateDoc(doc(db, 'roadsideProviders', p.id), {
          status: targetStatus,
          active: false,
          isOnline: false,
          rejectionReason: (
            rejectReasonDrafts[p.id]?.trim() ||
            (targetStatus === 'rejected' ? 'يرجى استكمال البيانات وإعادة التقديم' : 'تم إيقاف الوحدة من الإشراف')
          ).slice(0, 250),
          approvedByUid: currentSupervisorUid,
          approvedByName: currentSupervisorName.slice(0, 120),
          updatedAt: serverTimestamp(),
        }),
        deleteDoc(doc(db, 'roadsideMapPins', p.id)).catch(() => {}),
      ]);
      setOpenRejectProviderId(null);
      setBanner({
        type: 'success',
        text:
          targetStatus === 'rejected'
            ? `تم رفض طلب ${p.providerName}.`
            : `تم إيقاف وحدة ${p.providerName} وإخفاؤها من الخريطة.`,
      });
    } catch {
      setBanner({ type: 'error', text: 'تعذر تحديث حالة وحدة الإنقاذ.' });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4">
          <div className="text-xs font-bold text-amber-800">بانتظار التسعير والتوجيه</div>
          <div className="text-2xl font-extrabold font-mono-nums text-amber-950 mt-1">
            {stats.pendingDispatch}
          </div>
        </div>
        <div className="rounded-2xl bg-orange-50 border border-orange-200 p-4">
          <div className="text-xs font-bold text-orange-800">عمليات إنقاذ نشطة الآن</div>
          <div className="text-2xl font-extrabold font-mono-nums text-orange-950 mt-1">
            {stats.activeOnRoad}
          </div>
        </div>
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4">
          <div className="text-xs font-bold text-emerald-800">وحدات متاحة على الخريطة</div>
          <div className="text-2xl font-extrabold font-mono-nums text-emerald-950 mt-1">
            {stats.onlineUnits}
          </div>
        </div>
        <div className="rounded-2xl bg-sky-50 border border-sky-200 p-4">
          <div className="text-xs font-bold text-sky-800">طلبات انضمام بانتظار المراجعة</div>
          <div className="text-2xl font-extrabold font-mono-nums text-sky-950 mt-1">
            {stats.pendingProviders}
          </div>
        </div>
      </div>

      {banner && (
        <div
          className={`rounded-2xl border px-4 py-3 text-xs sm:text-sm font-bold flex items-center justify-between gap-2 ${
            banner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <span>{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="underline text-xs cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      )}

      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setSubTab('requests')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold flex items-center gap-2 cursor-pointer ${
            subTab === 'requests'
              ? 'bg-[#13202C] text-white'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <ShieldAlert className="w-4 h-4" />
          <span>طلبات الإنقاذ ({requests.length})</span>
          {stats.pendingDispatch > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-[#C86D24] text-white text-[10px] font-mono-nums">
              {stats.pendingDispatch}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setSubTab('providers')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold flex items-center gap-2 cursor-pointer ${
            subTab === 'providers'
              ? 'bg-[#13202C] text-white'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <Truck className="w-4 h-4" />
          <span>أصحاب الأوناش والفنيون ({providers.length})</span>
          {stats.pendingProviders > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-mono-nums">
              {stats.pendingProviders}
            </span>
          )}
        </button>
      </div>

      {/* ==================== SUB-TAB 1: ROADSIDE REQUESTS ==================== */}
      {subTab === 'requests' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['all', 'الكل'],
                ['pending_dispatch', 'بانتظار التوجيه'],
                ['quoted', 'بانتظار تأكيد العميل'],
                ['active', 'نشط على الطريق'],
                ['completed', 'مكتمل'],
                ['cancelled', 'ملغي'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setRequestFilter(k)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  requestFilter === k
                    ? 'bg-[#C86D24] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          {filteredRequests.length === 0 ? (
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-8 text-center text-sm font-bold text-slate-500">
              لا توجد طلبات إنقاذ مطابقة لهذا التصنيف حالياً.
            </div>
          ) : (
            <div className="space-y-4">
              {filteredRequests.map((req) => {
                const statusMeta = ROADSIDE_STATUS_META[req.status];
                const rawPriceStr =
                  priceDrafts[req.id] ??
                  (req.providerNetPriceEgp > 0 ? String(req.providerNetPriceEgp) : '');
                const previewFees = calculateRoadsideFees(Number(rawPriceStr) || 0);
                const selectedUnitId = unitDrafts[req.id] ?? req.assignedProviderId ?? '';

                // Sort approved providers: online first, then closest Haversine distance
                const sortedUnits = [...approvedProviders].sort((a, b) => {
                  if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
                  const distA = haversineDistanceKm(
                    { lat: req.locationLat, lng: req.locationLng },
                    { lat: a.lat, lng: a.lng }
                  );
                  const distB = haversineDistanceKm(
                    { lat: req.locationLat, lng: req.locationLng },
                    { lat: b.lat, lng: b.lng }
                  );
                  return distA - distB;
                });

                const targetUnit =
                  approvedProviders.find((p) => p.id === selectedUnitId) || null;
                const targetUnitPhone =
                  targetUnit?.providerPhone || req.assignedProviderPhone || '';
                const targetUnitName =
                  targetUnit?.providerName || req.assignedProviderName || 'وحدة الإنقاذ';
                const targetUnitNetPrice =
                  previewFees.providerNetPriceEgp > 0
                    ? previewFees.providerNetPriceEgp
                    : req.providerNetPriceEgp;
                const roadsideWaMessage = targetUnitPhone
                  ? buildRoadsideDispatchWhatsAppMessage({
                      request: req,
                      providerName: targetUnitName,
                      netPriceEgp: targetUnitNetPrice,
                      supervisorNote: noteDrafts[req.id] ?? req.supervisorNote ?? '',
                    })
                  : '';

                return (
                  <div
                    key={req.id}
                    className="rounded-2xl bg-white border border-slate-200 shadow-xs p-4 space-y-3.5"
                  >
                    {/* Header Row */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-1 rounded-lg bg-[#13202C] text-white text-xs font-mono-nums font-extrabold">
                          {req.requestNumber}
                        </span>
                        <span className="text-sm font-extrabold text-[#13202C]">
                          {ROADSIDE_SERVICE_META[req.serviceType]?.label}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-bold ${statusMeta.bgClass} ${statusMeta.textClass}`}
                        >
                          {statusMeta.label}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <a
                          href={`https://www.google.com/maps/search/?api=1&query=${req.locationLat},${req.locationLng}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-50 border border-sky-200 text-sky-800 text-[11px] font-extrabold hover:bg-sky-100"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          <span>موقع GPS</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                        <a
                          href={`tel:${req.customerPhone}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 text-[#13202C] text-[11px] font-extrabold"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span className="font-mono-nums">{req.customerPhone}</span>
                        </a>
                        <a
                          href={`https://wa.me/${normalizeEgyptPhone(req.customerPhone)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-extrabold"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>واتساب</span>
                        </a>
                      </div>
                    </div>

                    {/* Compact Live Indicator */}
                    <SanadRoadsideStatusIndicator
                      request={req}
                      viewerRole="supervisor"
                      compact
                    />

                    {/* Details Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs bg-slate-50 rounded-xl p-3 border border-slate-200">
                      <div>
                        <span className="font-bold text-slate-500">العميل:</span>{' '}
                        <span className="font-extrabold text-[#13202C]">{req.customerName}</span>
                      </div>
                      <div>
                        <span className="font-bold text-slate-500">السيارة:</span>{' '}
                        <span className="font-bold text-[#13202C]">{req.vehicleInfo}</span>
                      </div>
                      <div>
                        <span className="font-bold text-slate-500">الطريق:</span>{' '}
                        <span className="text-slate-700">{req.corridorLabel}</span>
                      </div>
                      <div className="md:col-span-2">
                        <span className="font-bold text-slate-500">الموقع:</span>{' '}
                        <span className="text-slate-700">{req.locationLabel}</span>
                      </div>
                      {req.towDestination && (
                        <div>
                          <span className="font-bold text-slate-500">وجهة السحب:</span>{' '}
                          <span className="font-bold text-[#C86D24]">{req.towDestination}</span>
                        </div>
                      )}
                      {req.problemNotes && (
                        <div className="md:col-span-3">
                          <span className="font-bold text-slate-500">ملاحظات العطل:</span>{' '}
                          <span className="text-slate-700">{req.problemNotes}</span>
                        </div>
                      )}
                    </div>

                    {/* Customer Attached Breakdown Photos */}
                    <IssuePhotosGallery
                      photos={req.issuePhotoUrls}
                      title="صور السيارة / العطل المرفقة من العميل"
                      compact
                    />

                    {/* Supervisor Quoting + Dispatch Console (Hidden 10% Customer App Fee) */}
                    {req.status !== 'completed' && req.status !== 'cancelled' && (
                      <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 space-y-3">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          <div className="space-y-1">
                            <label className="text-[11px] font-extrabold text-[#13202C]">
                              صافي مستحق صاحب الونش / الفني (ج.م)
                            </label>
                            <input
                              type="number"
                              min={0}
                              step={10}
                              value={rawPriceStr}
                              onChange={(e) =>
                                setPriceDrafts((prev) => ({ ...prev, [req.id]: e.target.value }))
                              }
                              placeholder="مثال: 500"
                              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-mono-nums font-bold text-[#13202C]"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="text-[11px] font-extrabold text-[#13202C]">
                              اختيار وحدة الإنقاذ (المتاحون والأقرب أولاً)
                            </label>
                            <select
                              value={selectedUnitId}
                              onChange={(e) =>
                                setUnitDrafts((prev) => ({ ...prev, [req.id]: e.target.value }))
                              }
                              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-[#13202C]"
                            >
                              <option value="">-- اختر وحدة إنقاذ معتمدة --</option>
                              {sortedUnits.map((u) => {
                                const dist = haversineDistanceKm(
                                  { lat: req.locationLat, lng: req.locationLng },
                                  { lat: u.lat, lng: u.lng }
                                );
                                return (
                                  <option key={u.id} value={u.id}>
                                    {u.isOnline ? '🟢 متاح' : '⚪ غير متصل'} · {u.providerName} (
                                    {ROADSIDE_PROVIDER_TYPE_META[u.unitType]?.label}) ~{dist.toFixed(1)} كم
                                  </option>
                                );
                              })}
                            </select>
                          </div>

                          <div className="space-y-1">
                            <label className="text-[11px] font-extrabold text-[#13202C]">
                              ملاحظة للعميل / وقت الوصول المتوقع
                            </label>
                            <input
                              type="text"
                              value={noteDrafts[req.id] ?? req.supervisorNote ?? ''}
                              onChange={(e) =>
                                setNoteDrafts((prev) => ({ ...prev, [req.id]: e.target.value }))
                              }
                              placeholder="مثال: الونش يتحرك خلال 15 دقيقة"
                              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-[#13202C]"
                            />
                          </div>
                        </div>

                        {/* Hidden 10% Breakdown Preview (Supervisor & Owner ONLY) */}
                        {previewFees.providerNetPriceEgp > 0 && (
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs bg-white rounded-xl px-3 py-2 border border-amber-200 font-mono-nums">
                            <span className="text-slate-700">
                              صافي صاحب الونش (100%):{' '}
                              <strong className="text-[#13202C]">
                                {previewFees.providerNetPriceEgp.toLocaleString('ar-EG')} ج.م
                              </strong>
                            </span>
                            <span className="text-emerald-800">
                              رسوم التطبيق المخفية (10%):{' '}
                              <strong>+{previewFees.appFeeAmountEgp.toLocaleString('ar-EG')} ج.م</strong>
                            </span>
                            <span className="text-[#C86D24]">
                              الإجمالي الظاهر للعميل (مدمج):{' '}
                              <strong>{previewFees.customerTotalEgp.toLocaleString('ar-EG')} ج.م</strong>
                            </span>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={busyId === req.id}
                            onClick={() => void handleDispatchOrQuote(req, 'quote')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                          >
                            {busyId === req.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Send className="w-3.5 h-3.5" />
                            )}
                            <span>إرسال التسعيرة للعميل</span>
                          </button>

                          <button
                            type="button"
                            disabled={busyId === req.id}
                            onClick={() => void handleDispatchOrQuote(req, 'direct_dispatch')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#C86D24] hover:bg-[#b05c1c] text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                          >
                            <Truck className="w-3.5 h-3.5" />
                            <span>توجيه فوري للوحدة الآن</span>
                          </button>

                          {targetUnitPhone && roadsideWaMessage && (
                            <>
                              <a
                                href={buildWhatsAppUrl(targetUnitPhone, roadsideWaMessage)}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="إرسال تفاصيل البلاغ وموقع GPS وصافي مستحق الونش (100% بدون ذكر العمولة) على واتساب"
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 hover:bg-emerald-100 text-xs font-extrabold transition"
                              >
                                <MessageCircle className="w-3.5 h-3.5 text-emerald-700" />
                                <span>واتساب للونش بالتفاصيل والـ GPS</span>
                              </a>
                              <button
                                type="button"
                                onClick={() => {
                                  void navigator.clipboard?.writeText(roadsideWaMessage).then(() => {
                                    setCopiedWaId(req.id);
                                    setTimeout(
                                      () => setCopiedWaId((prev) => (prev === req.id ? null : prev)),
                                      2500
                                    );
                                  });
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-bold cursor-pointer"
                              >
                                {copiedWaId === req.id ? (
                                  <>
                                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                                    <span className="text-emerald-700">تم النسخ</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3.5 h-3.5" />
                                    <span>نسخ الرسالة</span>
                                  </>
                                )}
                              </button>
                            </>
                          )}

                          {(req.status === 'dispatched' ||
                            req.status === 'arrived' ||
                            req.status === 'working') && (
                            <button
                              type="button"
                              disabled={busyId === req.id}
                              onClick={() => void handleSupervisorComplete(req)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>تأكيد اكتمال الإنقاذ</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() =>
                              setOpenCancelId(openCancelId === req.id ? null : req.id)
                            }
                            className="ms-auto inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs font-extrabold cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>إلغاء</span>
                          </button>
                        </div>

                        {openCancelId === req.id && (
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <input
                              type="text"
                              value={cancelReasonDrafts[req.id] || ''}
                              onChange={(e) =>
                                setCancelReasonDrafts((prev) => ({
                                  ...prev,
                                  [req.id]: e.target.value,
                                }))
                              }
                              placeholder="سبب الإلغاء..."
                              className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-rose-200 bg-white text-xs"
                            />
                            <button
                              type="button"
                              disabled={busyId === req.id}
                              onClick={() => void handleSupervisorCancel(req)}
                              className="px-3.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-extrabold cursor-pointer"
                            >
                              تأكيد الإلغاء
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Completed Financial Summary (Supervisor View) */}
                    {req.status === 'completed' && req.customerTotalEgp > 0 && (
                      <div className="flex flex-wrap items-center gap-4 text-xs bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 font-mono-nums">
                        <span>
                          إجمالي العميل:{' '}
                          <strong>{req.customerTotalEgp.toLocaleString('ar-EG')} ج.م</strong>
                        </span>
                        <span>
                          صافي الوحدة:{' '}
                          <strong>{req.providerNetPriceEgp.toLocaleString('ar-EG')} ج.م</strong>
                        </span>
                        <span className="text-emerald-800">
                          عمولة التطبيق المخفية (10%):{' '}
                          <strong>{req.appFeeAmountEgp.toLocaleString('ar-EG')} ج.م</strong>
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== SUB-TAB 2: PROVIDERS MANAGEMENT ==================== */}
      {subTab === 'providers' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['all', 'الكل'],
                ['pending', 'بانتظار المراجعة'],
                ['approved', 'معتمد'],
                ['other', 'مرفوض / موقوف'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setProviderFilter(k)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  providerFilter === k
                    ? 'bg-[#C86D24] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          {filteredProviders.length === 0 ? (
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-8 text-center text-sm font-bold text-slate-500">
              لا توجد وحدات إنقاذ مسجلة في هذا التصنيف حالياً.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredProviders.map((p) => (
                <div
                  key={p.id}
                  className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-extrabold text-[#13202C] flex items-center gap-1.5">
                        <span>{p.providerName}</span>
                        {p.status === 'approved' && p.isOnline && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">
                            متاح الآن
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-bold text-[#C86D24]">
                        {ROADSIDE_PROVIDER_TYPE_META[p.unitType]?.label}
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold ${
                        p.status === 'approved'
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : p.status === 'pending'
                            ? 'bg-amber-50 text-amber-800 border border-amber-200'
                            : 'bg-rose-50 text-rose-800 border border-rose-200'
                      }`}
                    >
                      {p.status === 'approved'
                        ? 'معتمد'
                        : p.status === 'pending'
                          ? 'بانتظار المراجعة'
                          : p.status === 'rejected'
                            ? 'مرفوض'
                            : 'موقوف'}
                    </span>
                  </div>

                  <div className="text-xs text-slate-600 space-y-1 bg-slate-50 rounded-xl p-3 border border-slate-100">
                    <div>
                      <span className="font-bold">الوحدة:</span> {p.vehicleModel} · لوحة:{' '}
                      <strong className="text-[#13202C]">{p.plateNumber}</strong>
                    </div>
                    <div>
                      <span className="font-bold">الهاتف:</span>{' '}
                      <span className="font-mono-nums font-bold text-[#13202C]">{p.providerPhone}</span>
                    </div>
                    <div>
                      <span className="font-bold">نطاق التغطية:</span> {p.coverageArea}
                    </div>
                    {p.notes && (
                      <div>
                        <span className="font-bold">التجهيزات:</span> {p.notes}
                      </div>
                    )}
                    <div>
                      <span className="font-bold">عمليات مكتملة:</span>{' '}
                      <span className="font-mono-nums font-bold">{p.rescuesCount}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={`tel:${p.providerPhone}`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 text-[#13202C] text-xs font-bold"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>اتصال</span>
                    </a>
                    {p.status !== 'approved' && (
                      <button
                        type="button"
                        disabled={busyId === p.id}
                        onClick={() => void handleApproveProvider(p)}
                        className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>اعتماد وتفعيل</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setOpenRejectProviderId(openRejectProviderId === p.id ? null : p.id)
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 text-xs font-extrabold cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>{p.status === 'pending' ? 'رفض' : 'إيقاف'}</span>
                    </button>
                  </div>

                  {openRejectProviderId === p.id && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <input
                        type="text"
                        value={rejectReasonDrafts[p.id] || ''}
                        onChange={(e) =>
                          setRejectReasonDrafts((prev) => ({
                            ...prev,
                            [p.id]: e.target.value,
                          }))
                        }
                        placeholder="سبب الرفض أو الإيقاف..."
                        className="flex-1 min-w-[160px] px-3 py-1.5 rounded-lg border border-rose-200 bg-white text-xs"
                      />
                      <button
                        type="button"
                        disabled={busyId === p.id}
                        onClick={() =>
                          void handleRejectOrSuspendProvider(
                            p,
                            p.status === 'pending' ? 'rejected' : 'suspended'
                          )
                        }
                        className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-extrabold cursor-pointer"
                      >
                        تأكيد
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
