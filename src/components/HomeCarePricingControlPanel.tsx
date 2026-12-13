import React, { useEffect, useMemo, useState } from 'react';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  Activity,
  AlertCircle,
  ArrowUpLeft,
  Calculator,
  CheckCircle2,
  EyeOff,
  HeartPulse,
  Minus,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Syringe,
  Undo2,
  Zap,
} from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  DEFAULT_HOME_CARE_PRICING_CONFIG,
  HomeCarePricingConfig,
} from '../types';
import { logAdminAction } from '../utils/adminAuditLog';
import { calculateHomeCarePricing, HOME_CARE_APP_FEE_PERCENT } from '../utils/sanadFees';
import { formatEGP } from '../utils/pricing';

interface HomeCarePricingControlPanelProps {
  supervisorDisplayName: string;
  onOpenHomeCareRequests?: () => void;
  compact?: boolean;
}

type ServicePriceField =
  | 'injectionNetEgp'
  | 'ivDripNetEgp'
  | 'vitalsCheckNetEgp'
  | 'woundDressingNetEgp'
  | 'catheterElderlyNetEgp'
  | 'customNursingNetEgp';

interface ServiceRowMeta {
  field: ServicePriceField;
  titleAr: string;
  descAr: string;
  icon: React.ReactNode;
}

const SERVICE_ROWS: ServiceRowMeta[] = [
  {
    field: 'injectionNetEgp',
    titleAr: 'إعطاء حقن (عضل / وريد / تحت الجلد)',
    descAr: 'حقن عضل أو وريد أو تحت الجلد بأدوات معقمة',
    icon: <Syringe className="w-4 h-4 text-[#0F766E]" />,
  },
  {
    field: 'ivDripNetEgp',
    titleAr: 'تركيب كانيولا ووضع محاليل وريدية',
    descAr: 'تركيب كانيولا ومتابعة المحلول الوريدي بالمنزل',
    icon: <Activity className="w-4 h-4 text-sky-700" />,
  },
  {
    field: 'vitalsCheckNetEgp',
    titleAr: 'قياس السكر والضغط والعلامات الحيوية',
    descAr: 'قياس ضغط الدم والسكر والأكسجين والحرارة',
    icon: <HeartPulse className="w-4 h-4 text-rose-600" />,
  },
  {
    field: 'woundDressingNetEgp',
    titleAr: 'غيار على الجروح والعمليات الجراحية',
    descAr: 'تنظيف وتعقيم وتغيير ضمادات الجروح والعمليات',
    icon: <ShieldCheck className="w-4 h-4 text-amber-700" />,
  },
  {
    field: 'catheterElderlyNetEgp',
    titleAr: 'رعاية مسنين / تركيب قسطرة أو جلسة تمريض',
    descAr: 'تركيب أو تغيير قسطرة ورعاية تمريضية متكاملة',
    icon: <Stethoscope className="w-4 h-4 text-indigo-700" />,
  },
  {
    field: 'customNursingNetEgp',
    titleAr: 'خدمة تمريضية منزلية أخرى',
    descAr: 'خدمات تمريضية خاصة حسب وصف الحالة الطبية',
    icon: <Sparkles className="w-4 h-4 text-slate-700" />,
  },
];

function formatArabicDate(val: unknown): string {
  if (!val) return '';
  let d: Date | null = null;
  if (typeof val === 'object' && val !== null && 'toDate' in val) {
    try {
      d = (val as { toDate: () => Date }).toDate();
    } catch {
      d = null;
    }
  } else if (typeof val === 'string' || typeof val === 'number') {
    const parsed = new Date(val);
    if (!Number.isNaN(parsed.getTime())) d = parsed;
  }
  if (!d) return '';
  try {
    return d.toLocaleString('ar-EG', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return d.toISOString().slice(0, 16).replace('T', ' ');
  }
}

function clampServiceNet(value: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(20, Math.min(50000, Math.round(value)));
}

function invertCustomerTotalToNet(customerTotalEgp: number): number {
  const safeTarget = Math.max(21, Math.min(52500, Math.round(customerTotalEgp)));
  const approxNet = Math.round(safeTarget / (1 + HOME_CARE_APP_FEE_PERCENT / 100));
  return Math.max(20, Math.min(50000, approxNet));
}

export function HomeCarePricingControlPanel({
  supervisorDisplayName,
  onOpenHomeCareRequests,
  compact = false,
}: HomeCarePricingControlPanelProps) {
  const [liveConfig, setLiveConfig] = useState<HomeCarePricingConfig>(
    DEFAULT_HOME_CARE_PRICING_CONFIG
  );
  const [draft, setDraft] = useState<HomeCarePricingConfig>(DEFAULT_HOME_CARE_PRICING_CONFIG);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Interactive Multi-Service Customer Preview Simulator
  const [simServices, setSimServices] = useState<ServicePriceField[]>([
    'injectionNetEgp',
    'vitalsCheckNetEgp',
  ]);
  const [simUrgent, setSimUrgent] = useState(false);

  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'homeCarePricing', 'default'),
      (snap) => {
        const merged: HomeCarePricingConfig = snap.exists()
          ? {
              ...DEFAULT_HOME_CARE_PRICING_CONFIG,
              ...(snap.data() as Partial<HomeCarePricingConfig>),
            }
          : DEFAULT_HOME_CARE_PRICING_CONFIG;
        setLiveConfig(merged);
        setDraft((prev) => {
          // On initial load or when clean, sync draft directly to live Firestore values
          if (!loaded) return merged;
          const prevClean =
            prev.injectionNetEgp === liveConfig.injectionNetEgp &&
            prev.ivDripNetEgp === liveConfig.ivDripNetEgp &&
            prev.vitalsCheckNetEgp === liveConfig.vitalsCheckNetEgp &&
            prev.woundDressingNetEgp === liveConfig.woundDressingNetEgp &&
            prev.catheterElderlyNetEgp === liveConfig.catheterElderlyNetEgp &&
            prev.customNursingNetEgp === liveConfig.customNursingNetEgp &&
            prev.extraServicePercent === liveConfig.extraServicePercent &&
            prev.urgentSurchargeNetEgp === liveConfig.urgentSurchargeNetEgp &&
            (prev.priceNote || '') === (liveConfig.priceNote || '');
          return prevClean ? merged : prev;
        });
        setLoaded(true);
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, 'homeCarePricing/default');
        setLoaded(true);
      }
    );
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const changedFieldsCount = useMemo(() => {
    let count = 0;
    for (const row of SERVICE_ROWS) {
      if (Number(draft[row.field]) !== Number(liveConfig[row.field])) count += 1;
    }
    if (Number(draft.extraServicePercent) !== Number(liveConfig.extraServicePercent)) count += 1;
    if (Number(draft.urgentSurchargeNetEgp) !== Number(liveConfig.urgentSurchargeNetEgp)) {
      count += 1;
    }
    if ((draft.priceNote || '').trim() !== (liveConfig.priceNote || '').trim()) count += 1;
    return count;
  }, [draft, liveConfig]);

  const urgentCalc = useMemo(
    () => calculateHomeCarePricing(Math.max(0, Number(draft.urgentSurchargeNetEgp) || 0)),
    [draft.urgentSurchargeNetEgp]
  );

  const simulatorBreakdown = useMemo(() => {
    const selectedNets = simServices
      .map((field) => clampServiceNet(Number(draft[field]), DEFAULT_HOME_CARE_PRICING_CONFIG[field]))
      .sort((a, b) => b - a);
    const extraRatio =
      Math.max(10, Math.min(100, Math.round(Number(draft.extraServicePercent) || 65))) / 100;
    const baseServicesNet = selectedNets.reduce(
      (sum, price, idx) => sum + (idx === 0 ? price : Math.round(price * extraRatio)),
      0
    );
    const urgentNet = simUrgent
      ? Math.max(0, Math.min(5000, Math.round(Number(draft.urgentSurchargeNetEgp) || 0)))
      : 0;
    return calculateHomeCarePricing(baseServicesNet + urgentNet);
  }, [simServices, simUrgent, draft]);

  const updateServiceNet = (field: ServicePriceField, nextNet: number) => {
    setFeedback(null);
    setDraft((prev) => ({
      ...prev,
      [field]: Math.max(0, Math.min(50000, Math.round(Number.isFinite(nextNet) ? nextNet : 0))),
    }));
  };

  const updateServiceByCustomerTotal = (field: ServicePriceField, customerTotal: number) => {
    setFeedback(null);
    const derivedNet = invertCustomerTotalToNet(customerTotal);
    setDraft((prev) => ({
      ...prev,
      [field]: derivedNet,
    }));
  };

  const applyBulkPercent = (percentDelta: number) => {
    setFeedback(null);
    const factor = 1 + percentDelta / 100;
    setDraft((prev) => {
      const next = { ...prev };
      for (const row of SERVICE_ROWS) {
        const current = Number(prev[row.field]) || DEFAULT_HOME_CARE_PRICING_CONFIG[row.field];
        const scaled = Math.round((current * factor) / 5) * 5;
        next[row.field] = clampServiceNet(scaled, DEFAULT_HOME_CARE_PRICING_CONFIG[row.field]);
      }
      return next;
    });
  };

  const roundAllToNearest5 = () => {
    setFeedback(null);
    setDraft((prev) => {
      const next = { ...prev };
      for (const row of SERVICE_ROWS) {
        const current = Number(prev[row.field]) || DEFAULT_HOME_CARE_PRICING_CONFIG[row.field];
        next[row.field] = clampServiceNet(
          Math.round(current / 5) * 5,
          DEFAULT_HOME_CARE_PRICING_CONFIG[row.field]
        );
      }
      next.urgentSurchargeNetEgp = Math.max(
        0,
        Math.min(5000, Math.round((Number(prev.urgentSurchargeNetEgp) || 0) / 5) * 5)
      );
      return next;
    });
  };

  const handleResetToDefaults = () => {
    setFeedback(null);
    setDraft({
      ...DEFAULT_HOME_CARE_PRICING_CONFIG,
      priceNote: draft.priceNote || '',
    });
  };

  const handleRevertUnsaved = () => {
    setFeedback(null);
    setDraft(liveConfig);
  };

  const toggleSimulatorService = (field: ServicePriceField) => {
    setSimServices((prev) => {
      if (prev.includes(field)) {
        return prev.length > 1 ? prev.filter((f) => f !== field) : prev;
      }
      return [...prev, field];
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const payload: HomeCarePricingConfig = {
      injectionNetEgp: clampServiceNet(
        Number(draft.injectionNetEgp),
        DEFAULT_HOME_CARE_PRICING_CONFIG.injectionNetEgp
      ),
      ivDripNetEgp: clampServiceNet(
        Number(draft.ivDripNetEgp),
        DEFAULT_HOME_CARE_PRICING_CONFIG.ivDripNetEgp
      ),
      vitalsCheckNetEgp: clampServiceNet(
        Number(draft.vitalsCheckNetEgp),
        DEFAULT_HOME_CARE_PRICING_CONFIG.vitalsCheckNetEgp
      ),
      woundDressingNetEgp: clampServiceNet(
        Number(draft.woundDressingNetEgp),
        DEFAULT_HOME_CARE_PRICING_CONFIG.woundDressingNetEgp
      ),
      catheterElderlyNetEgp: clampServiceNet(
        Number(draft.catheterElderlyNetEgp),
        DEFAULT_HOME_CARE_PRICING_CONFIG.catheterElderlyNetEgp
      ),
      customNursingNetEgp: clampServiceNet(
        Number(draft.customNursingNetEgp),
        DEFAULT_HOME_CARE_PRICING_CONFIG.customNursingNetEgp
      ),
      extraServicePercent: Math.max(
        10,
        Math.min(100, Math.round(Number(draft.extraServicePercent) || 65))
      ),
      urgentSurchargeNetEgp: Math.max(
        0,
        Math.min(5000, Math.round(Number(draft.urgentSurchargeNetEgp) || 0))
      ),
      priceNote: (draft.priceNote || '').trim().slice(0, 300),
      updatedByName: (supervisorDisplayName || 'مشرف العلاج المنزلي').trim().slice(0, 120),
    };

    setSaving(true);
    try {
      await setDoc(doc(db, 'homeCarePricing', 'default'), {
        ...payload,
        updatedAt: serverTimestamp(),
      });
      if (auth.currentUser?.uid) {
        void logAdminAction({
          category: 'pricing',
          action: 'تحديث تسعير سند العلاج المنزلي',
          summary: `حقن: ${payload.injectionNetEgp} ج.م · محاليل: ${payload.ivDripNetEgp} ج.م · قياس سكر وضغط: ${payload.vitalsCheckNetEgp} ج.م · غيار جروح: ${payload.woundDressingNetEgp} ج.م`,
          targetId: 'homeCarePricing/default',
          targetLabel: 'تسعير العلاج المنزلي',
          actorUid: auth.currentUser.uid,
          actorName: payload.updatedByName,
          actorRole: 'supervisor',
        });
      }
      setDraft(payload);
      setLiveConfig(payload);
      setFeedback({
        type: 'success',
        text: 'تم حفظ وتطبيق أسعار «سند العلاج المنزلي» فوراً — تظهر للعملاء الآن تلقائياً شاملة عمولة 5% المخفية.',
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'homeCarePricing/default');
      setFeedback({
        type: 'error',
        text: 'تعذر حفظ الأسعار حالياً. يرجى التأكد من صلاحية مشرف العلاج المنزلي والمحاولة مرة أخرى.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs"
    >
      {/* Top Editorial Header */}
      <div className="bg-[#13202C] text-white px-5 sm:px-6 py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-teal-300 font-bold">
            <HeartPulse className="w-4 h-4 shrink-0" />
            <span>لوحة التسعير الفوري · سند العلاج المنزلي</span>
            <span aria-hidden="true" className="text-slate-500">
              ·
            </span>
            <span className="inline-flex items-center gap-1 text-amber-300">
              <EyeOff className="w-3.5 h-3.5" />
              <span>عمولة {HOME_CARE_APP_FEE_PERCENT}% مخفية وتُحسب تلقائياً</span>
            </span>
          </div>
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-white">
            التحكم الفوري في أسعار خدمات التمريض المنزلي
          </h2>
          <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
            عدّل صافي أجر الممرض/الممرضة أو السعر النهائي للعميل مباشرة لأي خدمة، وسيقوم النظام فوراً
            باحتساب عمولة سند (5% مخفية لا تظهر للعميل) وتحديث الأسعار على التطبيق لحظياً.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onOpenHomeCareRequests && (
            <button
              type="button"
              onClick={onOpenHomeCareRequests}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>طلبات العلاج المنزلي</span>
              <ArrowUpLeft className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="submit"
            disabled={saving || !loaded}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#0D9488] text-white text-xs font-extrabold transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shadow-xs"
          >
            <Save className="w-4 h-4" />
            <span>
              {saving
                ? 'جاري الحفظ...'
                : changedFieldsCount > 0
                  ? `حفظ وتطبيق (${changedFieldsCount})`
                  : 'حفظ وتطبيق الأسعار فوراً'}
            </span>
          </button>
        </div>
      </div>

      <div className="p-5 sm:p-6 space-y-6">
        {/* Status & Quick Bulk Controls Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600">
            <span className="font-bold text-[#13202C]">
              الخدمات المُسعّرة: <span className="font-mono-nums text-[#0F766E]">6 خدمات</span>
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            {changedFieldsCount > 0 ? (
              <span className="font-bold text-[#C86D24]">
                يوجد {changedFieldsCount} {changedFieldsCount === 1 ? 'تعديل غير محفوظ' : 'تعديلات غير محفوظة'}
              </span>
            ) : (
              <span className="font-semibold text-emerald-700">
                جميع الأسعار متزامنة ومطبّقة حالياً للعملاء
              </span>
            )}
            {liveConfig.updatedByName && (
              <>
                <span aria-hidden="true" className="text-slate-300 hidden sm:inline">
                  ·
                </span>
                <span className="text-[11px] text-slate-500">
                  آخر تحديث: <strong className="text-[#13202C]">{liveConfig.updatedByName}</strong>
                  {liveConfig.updatedAt ? ` (${formatArabicDate(liveConfig.updatedAt)})` : ''}
                </span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => applyBulkPercent(-10)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-bold text-slate-700 cursor-pointer whitespace-nowrap"
            >
              تخفيض الكل 10%-
            </button>
            <button
              type="button"
              onClick={() => applyBulkPercent(10)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-bold text-slate-700 cursor-pointer whitespace-nowrap"
            >
              زيادة الكل 10%+
            </button>
            <button
              type="button"
              onClick={roundAllToNearest5}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-bold text-slate-700 cursor-pointer whitespace-nowrap"
            >
              تقريب لأقرب 5 ج.م
            </button>
          </div>
        </div>

        {/* Feedback Banner */}
        {feedback && (
          <div
            role="status"
            className={`rounded-xl px-4 py-3 text-xs font-bold border flex items-center gap-2 ${
              feedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-rose-50 border-rose-200 text-rose-900'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-700" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Dual-Input Live Pricing Table */}
        <div className="overflow-x-auto -mx-5 sm:mx-0">
          <div className="inline-block min-w-full align-middle px-5 sm:px-0">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F8F9FA] text-[11px] font-extrabold text-slate-600">
                  <th className="py-3 px-3 rounded-tr-xl">الخدمة التمريضية</th>
                  <th className="py-3 px-3 whitespace-nowrap">صافي أجر الممرض/ة (ج.م)</th>
                  <th className="py-3 px-3 whitespace-nowrap">
                    عمولة سند {HOME_CARE_APP_FEE_PERCENT}% (مخفية)
                  </th>
                  <th className="py-3 px-3 rounded-tl-xl whitespace-nowrap">
                    السعر النهائي الظاهر للعميل (ج.م)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {SERVICE_ROWS.map((row) => {
                  const netVal = Number(draft[row.field]) || 0;
                  const savedNetVal = Number(liveConfig[row.field]) || 0;
                  const isChanged = netVal !== savedNetVal;
                  const calc = calculateHomeCarePricing(netVal);
                  const savedCalc = calculateHomeCarePricing(savedNetVal);

                  return (
                    <tr
                      key={row.field}
                      className={`transition-colors ${
                        isChanged ? 'bg-amber-50/45' : 'hover:bg-slate-50/70'
                      }`}
                    >
                      <td className="py-3 px-3 min-w-[210px]">
                        <div className="flex items-start gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center shrink-0 mt-0.5">
                            {row.icon}
                          </div>
                          <div className="min-w-0">
                            <div className="font-extrabold text-[#13202C] leading-snug">
                              {row.titleAr}
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5">{row.descAr}</div>
                            {isChanged && (
                              <div className="text-[10px] font-bold text-[#C86D24] mt-1 tabular-nums">
                                السعر السابق للعميل: {formatEGP(savedCalc.customerTotalEgp)} ← الجديد:{' '}
                                {formatEGP(calc.customerTotalEgp)}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Editable Net Nurse Payout */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            aria-label={`تقليل سعر ${row.titleAr} بمقدار 10 جنيه`}
                            onClick={() => updateServiceNet(row.field, Math.max(20, netVal - 10))}
                            className="w-7 h-8 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 flex items-center justify-center cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <input
                            type="number"
                            min={20}
                            max={50000}
                            step={5}
                            value={draft[row.field]}
                            onChange={(e) => updateServiceNet(row.field, Number(e.target.value))}
                            className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-300 focus:border-[#0F766E] focus:outline-none text-xs font-extrabold text-center tabular-nums bg-white text-[#13202C]"
                          />
                          <button
                            type="button"
                            aria-label={`زيادة سعر ${row.titleAr} بمقدار 10 جنيه`}
                            onClick={() => updateServiceNet(row.field, Math.min(50000, netVal + 10))}
                            className="w-7 h-8 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 flex items-center justify-center cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>

                      {/* Automatic Hidden 5% Commission */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="font-mono-nums font-extrabold text-amber-700 tabular-nums">
                          +{formatEGP(calc.appFeeAmountEgp)}
                        </div>
                        <div className="text-[10px] text-slate-400">مخفية عن العميل</div>
                      </td>

                      {/* Dual-Input Editable Customer Total */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={21}
                            max={52500}
                            value={calc.customerTotalEgp}
                            onChange={(e) =>
                              updateServiceByCustomerTotal(row.field, Number(e.target.value))
                            }
                            title="يمكنك تعديل السعر الظاهر للعميل مباشرة وسيتم حساب صافي الممرض تلقائياً"
                            className="w-24 px-2.5 py-1.5 rounded-lg border border-teal-300 bg-teal-50/40 focus:bg-white focus:border-[#0F766E] focus:outline-none text-xs font-extrabold text-center tabular-nums text-[#0F766E]"
                          />
                          <span className="text-[11px] font-bold text-[#0F766E]">ج.م</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Additional Pricing Parameters (Urgent Surcharge, Extra Service %, Customer Note) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-slate-100">
          <div className="rounded-xl border border-slate-200 bg-[#FAFBFC] p-3.5 space-y-2">
            <label className="flex items-center gap-1.5 text-xs font-extrabold text-[#13202C]">
              <Zap className="w-3.5 h-3.5 text-[#C86D24]" />
              <span>رسوم الزيارة العاجلة الفورية (صافي ج.م)</span>
            </label>
            <input
              type="number"
              min={0}
              max={5000}
              step={5}
              value={draft.urgentSurchargeNetEgp}
              onChange={(e) => {
                setFeedback(null);
                setDraft((prev) => ({
                  ...prev,
                  urgentSurchargeNetEgp: Math.max(0, Math.min(5000, Number(e.target.value) || 0)),
                }));
              }}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-extrabold tabular-nums focus:border-[#0F766E] focus:outline-none"
            />
            <div className="flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
              <span>عمولة 5% مخفية: +{formatEGP(urgentCalc.appFeeAmountEgp)}</span>
              <span className="font-bold text-[#0F766E]">
                للعميل: +{formatEGP(urgentCalc.customerTotalEgp)}
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-[#FAFBFC] p-3.5 space-y-2">
            <label className="block text-xs font-extrabold text-[#13202C]">
              نسبة تسعير الخدمة الإضافية بنفس الزيارة (%)
            </label>
            <input
              type="number"
              min={10}
              max={100}
              step={5}
              value={draft.extraServicePercent}
              onChange={(e) => {
                setFeedback(null);
                setDraft((prev) => ({
                  ...prev,
                  extraServicePercent: Math.max(10, Math.min(100, Number(e.target.value) || 65)),
                }));
              }}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-extrabold tabular-nums focus:border-[#0F766E] focus:outline-none"
            />
            <p className="text-[11px] text-slate-500">
              عند طلب أكثر من خدمة معاً في نفس الزيارة تُحتسب الخدمة الإضافية بهذه النسبة (الافتراضي
              65%).
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-[#FAFBFC] p-3.5 space-y-2">
            <label className="block text-xs font-extrabold text-[#13202C]">
              ملاحظة تسعير اختيارية تظهر للعميل
            </label>
            <input
              type="text"
              maxLength={300}
              value={draft.priceNote}
              onChange={(e) => {
                setFeedback(null);
                setDraft((prev) => ({ ...prev, priceNote: e.target.value }));
              }}
              placeholder="مثال: الأسعار تشمل الانتقال داخل مطروح"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs focus:border-[#0F766E] focus:outline-none"
            />
            <p className="text-[11px] text-slate-500">
              تظهر بوضوح أسفل بطاقة التسعير عند العميل (حد أقصى 300 حرف).
            </p>
          </div>
        </div>

        {/* Live Customer vs Supervisor Pricing Simulator */}
        {!compact && (
          <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Calculator className="w-4 h-4 text-[#0F766E]" />
                <h3 className="text-sm font-extrabold text-[#13202C]">
                  محاكاة فورية للسعر قبل الحفظ (تجربة باقة متعددة الخدمات)
                </h3>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#13202C] cursor-pointer">
                <input
                  type="checkbox"
                  checked={simUrgent}
                  onChange={(e) => setSimUrgent(e.target.checked)}
                  className="w-4 h-4 accent-[#C86D24] rounded cursor-pointer"
                />
                <span>تفعيل «زيارة عاجلة الآن»</span>
              </label>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {SERVICE_ROWS.map((row) => {
                const selected = simServices.includes(row.field);
                return (
                  <button
                    key={row.field}
                    type="button"
                    onClick={() => toggleSimulatorService(row.field)}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#0F766E] text-white border-[#0F766E]'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-[#0F766E]'
                    }`}
                  >
                    {row.titleAr.split('(')[0].trim()}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* What Customer Sees */}
              <div className="rounded-xl border border-teal-200 bg-white p-4 flex items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] font-bold text-[#0F766E]">
                    ما يراه العميل تلقائياً (دون إظهار العمولة)
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    إجمالي الزيارة الشامل لـ {simServices.length}{' '}
                    {simServices.length === 1 ? 'خدمة' : 'خدمات'}
                    {simUrgent ? ' + عاجل الآن' : ''}
                  </div>
                </div>
                <div className="font-mono-nums text-xl font-extrabold text-[#13202C] tabular-nums shrink-0">
                  {formatEGP(simulatorBreakdown.customerTotalEgp)}
                </div>
              </div>

              {/* Internal Supervisor Breakdown */}
              <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 flex items-center justify-between gap-3 text-xs">
                <div className="space-y-1">
                  <div className="text-[11px] font-bold text-[#9A4E14]">
                    التفصيل الداخلي للمشرف والمحاسبة فقط
                  </div>
                  <div className="text-slate-700 tabular-nums">
                    صافي الممرض/ة:{' '}
                    <strong className="text-[#13202C]">
                      {formatEGP(simulatorBreakdown.providerNetPriceEgp)}
                    </strong>
                  </div>
                </div>
                <div className="text-left shrink-0 tabular-nums">
                  <div className="text-[11px] font-bold text-amber-800">
                    عمولة سند ({HOME_CARE_APP_FEE_PERCENT}%)
                  </div>
                  <div className="font-mono-nums text-base font-extrabold text-[#C86D24]">
                    +{formatEGP(simulatorBreakdown.appFeeAmountEgp)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Bottom Action Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleResetToDefaults}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>استعادة الأسعار الافتراضية</span>
            </button>
            {changedFieldsCount > 0 && (
              <button
                type="button"
                onClick={handleRevertUnsaved}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-amber-200 bg-amber-50 text-xs font-bold text-amber-900 hover:bg-amber-100 cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>تراجع عن التعديلات</span>
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={saving || !loaded}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs sm:text-sm font-extrabold cursor-pointer disabled:opacity-60 shadow-xs"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'جاري الحفظ...' : 'حفظ وتطبيق الأسعار فوراً'}</span>
          </button>
        </div>
      </div>
    </form>
  );
}
