import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Crop,
  Image as ImageIcon,
  Link2,
  Loader2,
  RotateCcw,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import { compressImageFileToDataUrl, isUploadedImageUrl } from '../utils/imageUpload';
import {
  composeStudioProductImage,
  processProductPhotoWithAI,
  StudioComposeOptions,
  StudioPaddingPreset,
  StudioProgressEvent,
} from '../utils/aiProductPhotoStudio';

interface ProductImagePickerProps {
  value: string;
  onChange: (nextUrl: string) => void;
  label?: string;
  compact?: boolean;
  /** Automatically remove background to pure white, auto-crop & studio-enhance on capture/upload (default: true) */
  defaultAiStudio?: boolean;
}

const PADDING_LABELS: Record<StudioPaddingPreset, string> = {
  tight: 'قص قريب',
  standard: 'قص متوازن',
  wide: 'هامش واسع',
};

export function ProductImagePicker({
  value,
  onChange,
  label = 'صورة المنتج (تصوير من المحل أو المعرض مع قص وخلفية بيضاء بالذكاء الاصطناعي)',
  compact = false,
  defaultAiStudio = true,
}: ProductImagePickerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const [aiStudioEnabled, setAiStudioEnabled] = useState(defaultAiStudio);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState<StudioProgressEvent | null>(null);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [sizeInfo, setSizeInfo] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Cached AI cutout & original photo so merchant/supervisor can compare or adjust framing live
  const [cutoutCanvas, setCutoutCanvas] = useState<HTMLCanvasElement | null>(null);
  const [originalDataUrl, setOriginalDataUrl] = useState<string | null>(null);
  const [studioDataUrl, setStudioDataUrl] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'studio' | 'original'>('studio');
  const [aiEngineLabel, setAiEngineLabel] = useState<string | null>(null);

  const [studioOptions, setStudioOptions] = useState<StudioComposeOptions>({
    paddingPreset: 'standard',
    softShadow: true,
    enhanceLighting: true,
  });

  // Reset cached studio comparison when parent clears value (e.g. after form submission)
  useEffect(() => {
    if (!value) {
      setCutoutCanvas(null);
      setOriginalDataUrl(null);
      setStudioDataUrl(null);
      setAiEngineLabel(null);
      setSizeInfo(null);
      setProgress(null);
      setViewMode('studio');
    }
  }, [value]);

  async function runAiStudioOnSource(source: File | string) {
    setProcessing(true);
    setErrorMsg(null);
    setSizeInfo(null);
    setProgress({
      stage: 'preparing',
      percent: 10,
      label: 'جاري تجهيز صورة المنتج للمعالجة بالذكاء الاصطناعي...',
    });

    try {
      const result = await processProductPhotoWithAI(source, studioOptions, (ev) => {
        setProgress(ev);
      });

      setCutoutCanvas(result.cutoutCanvas);
      setOriginalDataUrl(result.originalDataUrl);
      setStudioDataUrl(result.studioDataUrl);
      setViewMode('studio');
      setAiEngineLabel(
        result.engine === 'ai_neural'
          ? 'تم عزل الخلفية إلى أبيض نقي وقص وضبط الصورة بالذكاء الاصطناعي'
          : 'تم تنظيف الخلفية للأبيض وقص وضبط الصورة تلقائياً'
      );
      setSizeInfo(`خلفية بيضاء + قص تلقائي (${result.sizeKb} كيلوبايت)`);
      onChange(result.studioDataUrl);
      setShowUrlInput(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر معالجة الصورة بالذكاء الاصطناعي.');
    } finally {
      setProcessing(false);
    }
  }

  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    // Reset input value so selecting the same file again still triggers onChange
    e.target.value = '';
    if (!file) return;

    if (aiStudioEnabled) {
      await runAiStudioOnSource(file);
      return;
    }

    setProcessing(true);
    setErrorMsg(null);
    setSizeInfo(null);
    setProgress(null);
    setCutoutCanvas(null);
    setStudioDataUrl(null);
    setAiEngineLabel(null);

    try {
      const { dataUrl, sizeKb } = await compressImageFileToDataUrl(file);
      setOriginalDataUrl(dataUrl);
      setViewMode('original');
      onChange(dataUrl);
      setSizeInfo(`تم ضغط الصورة الأصلية بنجاح (${sizeKb} كيلوبايت)`);
      setShowUrlInput(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر معالجة الصورة المختارة.');
    } finally {
      setProcessing(false);
    }
  }

  function updateStudioOption(patch: Partial<StudioComposeOptions>) {
    const nextOptions: StudioComposeOptions = { ...studioOptions, ...patch };
    setStudioOptions(nextOptions);

    if (cutoutCanvas) {
      try {
        const { dataUrl, sizeKb } = composeStudioProductImage(cutoutCanvas, nextOptions);
        setStudioDataUrl(dataUrl);
        setViewMode('studio');
        setSizeInfo(`خلفية بيضاء + قص تلقائي (${sizeKb} كيلوبايت)`);
        onChange(dataUrl);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'تعذر تحديث إعدادات الصورة.');
      }
    }
  }

  function handleSwitchView(mode: 'studio' | 'original') {
    setViewMode(mode);
    if (mode === 'studio' && studioDataUrl) {
      onChange(studioDataUrl);
    } else if (mode === 'original' && originalDataUrl) {
      onChange(originalDataUrl);
    }
  }

  const isUploadedDataUrl = isUploadedImageUrl(value);
  const canManualAiEnhance = Boolean(value && !processing && !cutoutCanvas);

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="block text-xs font-semibold text-slate-700">{label}</label>
        <button
          type="button"
          onClick={() => setShowUrlInput((v) => !v)}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C86D24] hover:underline cursor-pointer"
        >
          <Link2 className="w-3 h-3" />
          <span>{showUrlInput ? 'إخفاء رابط الصورة' : 'أو لصق رابط صورة URL'}</span>
        </button>
      </div>

      {/* Automatic AI White-Background & Auto-Crop Toggle Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-gradient-to-l from-amber-50/90 via-white to-emerald-50/70 border border-amber-200/80">
        <label className="inline-flex items-center gap-2 text-xs font-bold text-[#13202C] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={aiStudioEnabled}
            onChange={(e) => setAiStudioEnabled(e.target.checked)}
            disabled={processing}
            className="w-4 h-4 accent-[#C86D24] rounded cursor-pointer"
          />
          <Sparkles className="w-4 h-4 text-[#C86D24] shrink-0" />
          <span>تعديل تلقائي بالذكاء الاصطناعي (خلفية بيضاء + قص وضبط الصورة)</span>
        </label>
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white text-emerald-700 border border-emerald-200">
          {aiStudioEnabled ? 'مفعّل تلقائياً' : 'معطّل'}
        </span>
      </div>

      {/* Hidden File Inputs: Gallery/Desktop & Direct Phone Camera */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileSelected}
        className="hidden"
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileSelected}
        className="hidden"
      />

      <div
        className={`flex flex-col sm:flex-row sm:items-start gap-3.5 bg-[#F8F9FA] border border-slate-200 rounded-xl ${
          compact ? 'p-2.5' : 'p-3.5'
        }`}
      >
        {/* Crisp Pure-White Studio Preview Thumbnail */}
        <div
          className={`${
            compact ? 'w-16 h-16' : 'w-24 h-24'
          } relative rounded-xl bg-white border border-slate-200 overflow-hidden flex items-center justify-center shrink-0 shadow-2xs`}
        >
          {value ? (
            <img
              src={value}
              alt="معاينة صورة المنتج"
              referrerPolicy="no-referrer"
              className={`w-full h-full ${
                cutoutCanvas && viewMode === 'studio' ? 'object-contain p-0.5' : 'object-cover'
              }`}
            />
          ) : (
            <ImageIcon className="w-7 h-7 text-slate-300" />
          )}

          {processing && (
            <div className="absolute inset-0 bg-white/85 backdrop-blur-[1px] flex flex-col items-center justify-center gap-1">
              <Loader2 className="w-5 h-5 text-[#C86D24] animate-spin" />
              {progress && (
                <span className="font-mono-nums text-[10px] font-extrabold text-[#13202C]">
                  {progress.percent}%
                </span>
              )}
            </div>
          )}

          {!processing && cutoutCanvas && viewMode === 'studio' && (
            <span
              title="تم التعديل بالذكاء الاصطناعي"
              className="absolute bottom-1 right-1 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-600/95 text-white text-[9px] font-bold shadow-xs"
            >
              <Sparkles className="w-2.5 h-2.5" />
              <span>AI</span>
            </span>
          )}
        </div>

        {/* Upload Actions & Live Studio Controls */}
        <div className="flex-1 min-w-0 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={processing}
              onClick={() => cameraInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#C86D24] text-white text-xs font-bold rounded-lg hover:bg-[#AE5D1D] disabled:opacity-50 transition-colors cursor-pointer shadow-2xs"
            >
              {processing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Camera className="w-3.5 h-3.5" />
              )}
              <span>{processing ? 'جاري التعديل بالذكاء الاصطناعي...' : 'تصوير المنتج بالكاميرا'}</span>
            </button>

            <button
              type="button"
              disabled={processing}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#13202C] text-white text-xs font-semibold rounded-lg hover:bg-[#1E3142] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>رفع من الجهاز / المعرض</span>
            </button>

            {canManualAiEnhance && (
              <button
                type="button"
                onClick={() => runAiStudioOnSource(value)}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold rounded-lg hover:bg-emerald-100 transition-colors cursor-pointer"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>تنظيف الخلفية للأبيض بالذكاء الاصطناعي</span>
              </button>
            )}

            {value && !processing && (
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setCutoutCanvas(null);
                  setOriginalDataUrl(null);
                  setStudioDataUrl(null);
                  setSizeInfo(null);
                  setErrorMsg(null);
                  setAiEngineLabel(null);
                  setProgress(null);
                }}
                aria-label="إزالة الصورة"
                className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>إزالة</span>
              </button>
            )}
          </div>

          {/* Live AI Progress Bar */}
          {processing && progress && (
            <div className="space-y-1.5 bg-white border border-amber-200 rounded-lg p-2.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#13202C]">
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#C86D24] animate-pulse" />
                  <span>{progress.label}</span>
                </span>
                <span className="font-mono-nums text-[#C86D24] font-bold">
                  {progress.percent}%
                </span>
              </div>
              <div className="w-full h-1.5 bg-amber-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-l from-[#C86D24] to-emerald-500 rounded-full transition-all duration-300"
                  style={{ width: `${Math.max(8, progress.percent)}%` }}
                />
              </div>
            </div>
          )}

          {/* Post-AI Instant Framing & Before/After Controls */}
          {!processing && cutoutCanvas && studioDataUrl && originalDataUrl && (
            <div className="space-y-2 bg-white border border-emerald-200/90 rounded-lg p-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-800">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>{aiEngineLabel || 'تم التعديل بالذكاء الاصطناعي بنجاح'}</span>
                </span>

                {/* Before / After Toggle */}
                <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-md text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => handleSwitchView('studio')}
                    className={`px-2 py-1 rounded transition-colors cursor-pointer ${
                      viewMode === 'studio'
                        ? 'bg-white text-emerald-800 shadow-2xs'
                        : 'text-slate-600 hover:text-[#13202C]'
                    }`}
                  >
                    بعد التعديل (خلفية بيضاء)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchView('original')}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded transition-colors cursor-pointer ${
                      viewMode === 'original'
                        ? 'bg-white text-[#13202C] shadow-2xs'
                        : 'text-slate-600 hover:text-[#13202C]'
                    }`}
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>الأصلية</span>
                  </button>
                </div>
              </div>

              {/* Instant Re-Crop & Lighting Controls (Zero AI Wait) */}
              {viewMode === 'studio' && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-slate-100">
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-500 ml-1">
                    <Crop className="w-3 h-3 text-[#C86D24]" />
                    <span>القص:</span>
                  </span>
                  {(['tight', 'standard', 'wide'] as StudioPaddingPreset[]).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => updateStudioOption({ paddingPreset: preset })}
                      className={`px-2 py-1 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer ${
                        studioOptions.paddingPreset === preset
                          ? 'bg-[#13202C] text-white border-[#13202C]'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-[#C86D24]'
                      }`}
                    >
                      {PADDING_LABELS[preset]}
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={() =>
                      updateStudioOption({ enhanceLighting: !studioOptions.enhanceLighting })
                    }
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer ${
                      studioOptions.enhanceLighting
                        ? 'bg-amber-50 text-[#B45309] border-amber-300'
                        : 'bg-slate-50 text-slate-500 border-slate-200'
                    }`}
                  >
                    <Sun className="w-3 h-3" />
                    <span>ضبط الإضاءة</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => updateStudioOption({ softShadow: !studioOptions.softShadow })}
                    className={`px-2 py-1 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer ${
                      studioOptions.softShadow
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                        : 'bg-slate-50 text-slate-500 border-slate-200'
                    }`}
                  >
                    ظل استوديو ناعم
                  </button>
                </div>
              )}
            </div>
          )}

          {!processing && sizeInfo ? (
            <p className="text-[11px] font-medium text-emerald-700">{sizeInfo}</p>
          ) : !processing ? (
            <p className="text-[11px] text-slate-500 leading-relaxed">
              {isUploadedDataUrl
                ? 'تم إرفاق صورة حقيقية مضغوطة وجاهزة للعرض السريع.'
                : aiStudioEnabled
                  ? 'صوّر المنتج مباشرة من المحل أو ارفعه من المعرض — سيقوم الذكاء الاصطناعي تلقائياً بإزالة الخلفية لجعلها بيضاء نقية وقص الصورة وضبط إضاءتها.'
                  : 'اختياري: ارفع صورة من موبايلك أو اتركه فارغاً لاستخدام صورة القسم الافتراضية.'}
            </p>
          ) : null}
        </div>
      </div>

      {showUrlInput && (
        <input
          type="url"
          dir="ltr"
          maxLength={500}
          value={isUploadedDataUrl ? '' : value}
          onChange={(e) => {
            setSizeInfo(null);
            setErrorMsg(null);
            setCutoutCanvas(null);
            setStudioDataUrl(null);
            setOriginalDataUrl(null);
            onChange(e.target.value);
          }}
          placeholder="https://example.com/product.jpg"
          className="w-full text-xs text-right px-3 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
        />
      )}

      {errorMsg && <p className="text-[11px] font-medium text-rose-700">{errorMsg}</p>}
    </div>
  );
}
