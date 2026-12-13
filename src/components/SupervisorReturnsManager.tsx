import { useEffect, useMemo, useState } from 'react';
import {
  collection,
  doc,
  onSnapshot,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import {
  CheckCircle2,
  Eye,
  MessageCircle,
  RefreshCw,
  RotateCcw,
  Search,
  Store,
  X,
  XCircle,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  PAYMENT_METHOD_LABELS,
  RETURN_REASON_LABELS,
  RETURN_RESOLUTION_LABELS,
  RETURN_STATUS_META,
  ReturnRequest,
  ReturnRequestStatus,
} from '../types';
import { formatEGP } from '../utils/pricing';
import { buildWhatsAppUrl } from '../utils/whatsappMessages';

interface SupervisorReturnsManagerProps {
  supervisorName: string;
}

export function SupervisorReturnsManager({ supervisorName }: SupervisorReturnsManagerProps) {
  const [requests, setRequests] = useState<ReturnRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<ReturnRequestStatus | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});
  const [refundDraft, setRefundDraft] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    const unsub = onSnapshot(
      collection(db, 'returnRequests'),
      (snap) => {
        const list: ReturnRequest[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ReturnRequest, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setRequests(list);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'returnRequests');
      }
    );
    return () => unsub();
  }, []);

  const stats = useMemo(() => {
    return {
      pending: requests.filter((r) => r.status === 'pending').length,
      underReview: requests.filter((r) => r.status === 'under_review').length,
      approved: requests.filter((r) => r.status === 'approved').length,
      completed: requests.filter((r) => r.status === 'completed').length,
    };
  }, [requests]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return requests.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.requestNumber.toLowerCase().includes(q) ||
        r.orderNumber.toLowerCase().includes(q) ||
        r.customerName.toLowerCase().includes(q) ||
        r.companyName.toLowerCase().includes(q) ||
        r.itemNamesSummary.toLowerCase().includes(q)
      );
    });
  }, [requests, statusFilter, searchQuery]);

  async function handleUpdateStatus(req: ReturnRequest, nextStatus: ReturnRequestStatus) {
    setBusyId(req.id);
    try {
      const noteText = (notesDraft[req.id] ?? req.supervisorNotes ?? '').trim().slice(0, 500);
      const parsedRefund =
        refundDraft[req.id] !== undefined
          ? Math.max(0, Math.min(1000000, Number(refundDraft[req.id]) || 0))
          : req.refundAmount;

      await updateDoc(doc(db, 'returnRequests', req.id), {
        status: nextStatus,
        supervisorNotes: noteText,
        handledByName: (supervisorName || 'مشرف سند').trim().slice(0, 120),
        refundAmount: parsedRefund,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `returnRequests/${req.id}`);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* KPI Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
          <div className="text-xs font-bold text-amber-800">قيد الانتظار</div>
          <div className="font-mono-nums text-2xl font-extrabold text-amber-950 mt-1">
            {stats.pending}
          </div>
        </div>
        <div className="bg-sky-50 border border-sky-200 rounded-xl p-4">
          <div className="text-xs font-bold text-sky-800">قيد الفحص</div>
          <div className="font-mono-nums text-2xl font-extrabold text-sky-950 mt-1">
            {stats.underReview}
          </div>
        </div>
        <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-4">
          <div className="text-xs font-bold text-indigo-800">تمت الموافقة</div>
          <div className="font-mono-nums text-2xl font-extrabold text-indigo-950 mt-1">
            {stats.approved}
          </div>
        </div>
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
          <div className="text-xs font-bold text-emerald-800">مكتملة ومسواة</div>
          <div className="font-mono-nums text-2xl font-extrabold text-emerald-950 mt-1">
            {stats.completed}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث برقم الطلب، رقم الاسترجاع، اسم العميل أو الشركة..."
            className="w-full pr-9 pl-3 py-2 text-xs bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as ReturnRequestStatus | 'all')}
          className="px-3 py-2 text-xs font-bold bg-[#F8F9FA] border border-slate-200 rounded-lg text-[#13202C] focus:outline-none focus:border-[#C86D24]"
        >
          <option value="all">كل الحالات ({requests.length})</option>
          <option value="pending">قيد الانتظار</option>
          <option value="under_review">قيد الفحص والمراجعة</option>
          <option value="approved">تمت الموافقة</option>
          <option value="completed">مكتمل وتم التسوية</option>
          <option value="rejected">مرفوض</option>
        </select>
      </div>

      {/* Requests List */}
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
          جاري تحميل طلبات الاستبدال والاسترجاع...
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
          لا توجد طلبات استبدال أو استرجاع مطابقة حالياً.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((req) => {
            const st = RETURN_STATUS_META[req.status];
            const isBusy = busyId === req.id;
            const waMsg =
              `مرحباً أ/ ${req.customerName}، بخصوص طلب ${
                req.requestType === 'exchange' ? 'الاستبدال' : 'الاسترجاع'
              } رقم ${req.requestNumber} للطلب ${req.orderNumber} في متجر سند:\n` +
              `الحالة الحالية: ${st.label}\n` +
              `${
                (notesDraft[req.id] ?? req.supervisorNotes)
                  ? `ملاحظة المشرف: ${notesDraft[req.id] ?? req.supervisorNotes}`
                  : 'تم استلام طلبك وجاري المتابعة معك.'
              }`;
            const waUrl = buildWhatsAppUrl(req.customerPhone, waMsg);

            return (
              <div
                key={req.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-nums text-sm font-extrabold text-[#13202C]">
                        {req.requestNumber}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                          req.requestType === 'exchange'
                            ? 'bg-amber-50 text-[#9A4E12] border-amber-200'
                            : 'bg-slate-100 text-[#13202C] border-slate-200'
                        }`}
                      >
                        {req.requestType === 'exchange' ? (
                          <RefreshCw className="w-3 h-3" />
                        ) : (
                          <RotateCcw className="w-3 h-3" />
                        )}
                        <span>{req.requestType === 'exchange' ? 'استبدال' : 'استرجاع'}</span>
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-md border text-[11px] font-bold ${st.bgClass} ${st.textClass}`}
                      >
                        {st.label}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span>
                        العميل: <strong className="text-[#13202C]">{req.customerName}</strong> (
                        {req.companyName})
                      </span>
                      <span>
                        الطلب: <strong className="font-mono-nums">{req.orderNumber}</strong>
                      </span>
                      <span>· {PAYMENT_METHOD_LABELS[req.paymentMethod].label}</span>
                      {req.merchantName && (
                        <span className="inline-flex items-center gap-1 text-[#C86D24] font-bold">
                          <Store className="w-3.5 h-3.5" />
                          {req.merchantName}
                        </span>
                      )}
                    </div>
                  </div>

                  {waUrl && (
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>مراسلة العميل واتساب</span>
                    </a>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                  <div className="md:col-span-8 space-y-2 text-xs">
                    <div className="p-3 rounded-xl bg-[#F8F9FA] border border-slate-200/80 space-y-1">
                      <div>
                        <span className="text-slate-500">الأصناف المشمولة: </span>
                        <strong className="text-[#13202C]">{req.itemNamesSummary}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500">السبب: </span>
                        <strong className="text-rose-700">{RETURN_REASON_LABELS[req.reason]}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500">التسوية المطلوبة: </span>
                        <strong className="text-[#13202C]">
                          {RETURN_RESOLUTION_LABELS[req.preferredResolution]}
                        </strong>
                      </div>
                      <div className="pt-1 border-t border-slate-200/70 text-slate-700 leading-relaxed">
                        «{req.details}»
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          قيمة التسوية / الاسترداد (ج.م)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={1000000}
                          value={refundDraft[req.id] ?? String(req.refundAmount)}
                          onChange={(e) =>
                            setRefundDraft((prev) => ({ ...prev, [req.id]: e.target.value }))
                          }
                          className="w-full px-3 py-2 text-xs font-mono-nums font-bold bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          رد المشرف / ملاحظة التسوية للعميل
                        </label>
                        <input
                          type="text"
                          maxLength={500}
                          value={notesDraft[req.id] ?? req.supervisorNotes ?? ''}
                          onChange={(e) =>
                            setNotesDraft((prev) => ({ ...prev, [req.id]: e.target.value }))
                          }
                          placeholder="مثال: تمت الموافقة وسيتم خصم المبلغ من مستحقات المرتب تلقائياً..."
                          className="w-full px-3 py-2 text-xs bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Evidence Image */}
                  <div className="md:col-span-4 flex flex-col justify-between gap-2">
                    {req.evidenceImageUrl ? (
                      <button
                        type="button"
                        onClick={() => setLightboxUrl(req.evidenceImageUrl)}
                        className="group relative w-full h-36 rounded-xl overflow-hidden border border-slate-200 bg-slate-50 cursor-pointer"
                      >
                        <img
                          src={req.evidenceImageUrl}
                          alt="صورة إثبات العميل"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                        <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#13202C]/80 text-white text-[10px] font-bold">
                          <Eye className="w-3 h-3" />
                          <span>تكبير الصورة</span>
                        </span>
                      </button>
                    ) : (
                      <div className="w-full h-24 rounded-xl border border-dashed border-slate-200 bg-[#F8F9FA] flex items-center justify-center text-[11px] text-slate-400">
                        لم يرفق العميل صورة
                      </div>
                    )}
                    {req.handledByName && (
                      <div className="text-[11px] text-slate-500">
                        آخر مراجعة بواسطة: <strong className="text-[#13202C]">{req.handledByName}</strong>
                      </div>
                    )}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleUpdateStatus(req, 'under_review')}
                    className="px-3 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    قيد الفحص
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleUpdateStatus(req, 'approved')}
                    className="px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    موافقة على الطلب
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleUpdateStatus(req, 'completed')}
                    className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>تأكيد الإتمام والتسوية ({formatEGP(Number(refundDraft[req.id] ?? req.refundAmount) || 0)})</span>
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleUpdateStatus(req, 'rejected')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>رفض الطلب</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Fullscreen Evidence Photo Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <div className="relative max-w-2xl w-full" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setLightboxUrl(null)}
              aria-label="إغلاق الصورة"
              className="absolute -top-10 left-0 p-2 rounded-full bg-white text-[#13202C] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={lightboxUrl}
              alt="صورة إثبات طلب الاسترجاع"
              className="w-full max-h-[80vh] object-contain rounded-xl bg-white"
            />
          </div>
        </div>
      )}
    </div>
  );
}
