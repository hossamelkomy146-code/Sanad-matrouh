import { useEffect, useState } from 'react';
import { CheckCircle2, Edit3, RefreshCw, ShieldCheck, Truck, X } from 'lucide-react';
import { DEFAULT_STORE_SHIPPING_FEE_EGP, formatEGP } from '../../utils/pricing';
import {
  sanitizeStoreShippingFee,
  saveStoreShippingSettings,
  useStoreShippingSettings,
} from '../../utils/storeShipping';
import { logAdminAction } from '../../utils/adminAuditLog';

interface SupervisorShippingFeeBarProps {
  reviewerLabel: string;
  canEdit: boolean;
  actorUid?: string;
  actorRole?: string;
}

const QUICK_FEE_PRESETS = [
  { value: 0, label: '0 ج.م (شحن مجاني)' },
  { value: 20, label: '20 ج.م' },
  { value: 30, label: '30 ج.م (الافتراضي)' },
  { value: 40, label: '40 ج.م' },
  { value: 50, label: '50 ج.م' },
];

export function SupervisorShippingFeeBar({
  reviewerLabel,
  canEdit,
  actorUid,
  actorRole,
}: SupervisorShippingFeeBarProps) {
  const settings = useStoreShippingSettings();
  const [editing, setEditing] = useState(false);
  const [feeInput, setFeeInput] = useState<string>(String(DEFAULT_STORE_SHIPPING_FEE_EGP));
  const [notesInput, setNotesInput] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  useEffect(() => {
    setFeeInput(String(settings.shippingFeeEgp));
    setNotesInput(settings.notes || '');
  }, [settings.shippingFeeEgp, settings.notes]);

  async function handleSave() {
    if (!canEdit) {
      setFeedback({
        type: 'error',
        text: 'تعديل مصاريف الشحن متاح لمشرف قسم المتجر الإلكتروني أو صاحب الموقع فقط.',
      });
      return;
    }

    const parsed = Number(feeInput);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1000) {
      setFeedback({
        type: 'error',
        text: 'يرجى إدخال قيمة صحيحة لمصاريف الشحن بين 0 و 1000 ج.م.',
      });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const prevFee = settings.shippingFeeEgp;
      const safeFee = sanitizeStoreShippingFee(parsed);
      const trimmedNotes = notesInput.trim().slice(0, 300);
      await saveStoreShippingSettings({
        shippingFeeEgp: safeFee,
        notes: trimmedNotes,
        updatedBy: reviewerLabel,
      });
      if (actorUid) {
        void logAdminAction({
          category: 'pricing',
          action: 'تعديل مصاريف الشحن للمتجر',
          summary: `تم تغيير مصاريف شحن المتجر الإلكتروني من ${formatEGP(prevFee)} إلى ${formatEGP(safeFee)}${trimmedNotes ? ` — ملاحظة: ${trimmedNotes}` : ''}`,
          targetId: 'store_shipping',
          targetLabel: 'مصاريف الشحن العامة بالمتجر',
          actorUid,
          actorName: reviewerLabel,
          actorRole: actorRole || 'مشرف المتجر',
        });
      }
      setEditing(false);
      setFeedback({
        type: 'success',
        text:
          safeFee === 0
            ? 'تم تفعيل الشحن المجاني (0 ج.م) في المتجر الإلكتروني فوراً لجميع طرق الدفع.'
            : `تم تحديث مصاريف الشحن والتوصيل في المتجر إلى ${formatEGP(safeFee)} لجميع طرق الدفع.`,
      });
    } catch (err) {
      console.error('Failed saving store shipping fee:', err);
      setFeedback({
        type: 'error',
        text: 'تعذر حفظ مصاريف الشحن. تأكد من صلاحية مشرف المتجر والمحاولة مرة أخرى.',
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="bg-white border border-amber-200/90 rounded-xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-amber-50 border border-amber-200 text-[#C86D24] flex items-center justify-center shrink-0">
            <Truck className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-[#13202C] flex flex-wrap items-center gap-2">
              <span>مصاريف الشحن والتوصيل في المتجر الإلكتروني (ديليفري)</span>
              <span className="font-mono-nums text-[11px] font-extrabold px-2 py-0.5 rounded-md bg-amber-100 text-[#9A4E12] border border-amber-300">
                {settings.shippingFeeEgp === 0
                  ? 'شحن مجاني (0 ج.م)'
                  : `${formatEGP(settings.shippingFeeEgp)} لكل طلب`}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600">
              <span>
                تُضاف تلقائياً على جميع طرق الدفع (كاش · إنستا باي / محافظ · فيزا · مرتب · تقسيط 3
                شهور).
              </span>
              {settings.notes && (
                <span className="text-[#9A4E12] font-semibold">• ملاحظة: {settings.notes}</span>
              )}
              {settings.updatedBy && (
                <span className="text-slate-400">• آخر تحديث: {settings.updatedBy}</span>
              )}
            </div>
          </div>
        </div>

        {canEdit ? (
          <button
            type="button"
            onClick={() => {
              setEditing((v) => !v);
              setFeedback(null);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border border-amber-300 bg-amber-50 text-[#9A4E12] hover:bg-amber-100 transition-colors cursor-pointer shrink-0"
          >
            {editing ? <X className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />}
            <span>{editing ? 'إغلاق التعديل' : 'تغيير مصاريف الشحن'}</span>
          </button>
        ) : (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-lg bg-slate-100 text-slate-600 border border-slate-200">
            <ShieldCheck className="w-3.5 h-3.5 text-slate-500" />
            <span>لمشرف المتجر فقط</span>
          </span>
        )}
      </div>

      {editing && canEdit && (
        <div className="pt-3 border-t border-amber-100 space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-600 pl-1">قيم سريعة:</span>
            {QUICK_FEE_PRESETS.map((preset) => {
              const isSelected = Number(feeInput) === preset.value;
              return (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => setFeeInput(String(preset.value))}
                  className={`px-2.5 py-1 text-[11px] font-bold rounded-lg border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#13202C] text-white border-[#13202C]'
                      : 'bg-[#F8F9FA] text-slate-700 border-slate-200 hover:border-[#C86D24]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-[#13202C] mb-1">
                قيمة مصاريف الشحن (ج.م)
              </label>
              <input
                type="number"
                min={0}
                max={1000}
                step={1}
                value={feeInput}
                onChange={(e) => setFeeInput(e.target.value)}
                dir="ltr"
                className="w-full text-xs font-mono-nums font-bold px-3 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-[#13202C] mb-1">
                سبب التعديل أو ملاحظة (اختياري)
              </label>
              <input
                type="text"
                maxLength={300}
                value={notesInput}
                onChange={(e) => setNotesInput(e.target.value)}
                placeholder="مثال: عرض شحن مجاني، أو تعديل موسمي لمصاريف التوصيل..."
                className="w-full text-xs px-3 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-slate-500">
              يمكنك أيضاً تعديل مصاريف الشحن لطلب بعينه من داخل بطاقة الطلب أدناه في الحالات الخاصة.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="px-3 py-1.5 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold text-white bg-[#C86D24] hover:bg-[#AE5D1D] rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
              >
                {saving ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
                <span>حفظ مصاريف الشحن</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {feedback && (
        <div
          className={`text-xs font-semibold px-3 py-2 rounded-lg border ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {feedback.text}
        </div>
      )}
    </div>
  );
}
