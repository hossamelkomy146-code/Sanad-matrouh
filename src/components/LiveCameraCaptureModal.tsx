import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  CreditCard,
  RefreshCw,
  ScanFace,
  SwitchCamera,
  X,
} from 'lucide-react';
import { compressCanvasToDataUrl, compressImageFileToDataUrl } from '../utils/imageUpload';

export type LiveCaptureMode = 'face' | 'id_front' | 'id_back';

interface LiveCameraCaptureModalProps {
  open: boolean;
  mode: LiveCaptureMode;
  onClose: () => void;
  onCaptured: (dataUrl: string) => void;
}

const MODE_CONFIG: Record<
  LiveCaptureMode,
  {
    title: string;
    subtitle: string;
    guideHint: string;
    defaultFacing: 'user' | 'environment';
    isFace: boolean;
  }
> = {
  face: {
    title: 'التقاط صورة حيّة للوجه بالكاميرا',
    subtitle: 'للتأكد من تطابق الملامح مع البطاقة الشخصية وصاحب الحساب',
    guideHint: 'ضع وجهك داخل الإطار البيضاوي في إضاءة واضحة وانظر مباشرة للكاميرا',
    defaultFacing: 'user',
    isFace: true,
  },
  id_front: {
    title: 'تصوير وجه البطاقة الشخصية بالكاميرا',
    subtitle: 'يجب أن يكون الاسم والرقم القومي والصورة واضحين بالكامل',
    guideHint: 'ضع وجه البطاقة داخل الإطار المستطيل وتجنب انعكاس الضوء',
    defaultFacing: 'environment',
    isFace: false,
  },
  id_back: {
    title: 'تصوير ظهر البطاقة الشخصية بالكاميرا',
    subtitle: 'يجب أن تكون الوظيفة والعنوان وتاريخ الصلاحية واضحين بالكامل',
    guideHint: 'ضع ظهر البطاقة داخل الإطار المستطيل في إضاءة جيدة',
    defaultFacing: 'environment',
    isFace: false,
  },
};

export function LiveCameraCaptureModal({
  open,
  mode,
  onClose,
  onCaptured,
}: LiveCameraCaptureModalProps) {
  const config = MODE_CONFIG[mode];
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [facingMode, setFacingMode] = useState<'user' | 'environment'>(config.defaultFacing);
  const [starting, setStarting] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [capturing, setCapturing] = useState(false);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraReady(false);
  }, []);

  const startCamera = useCallback(
    async (requestedFacing: 'user' | 'environment') => {
      stopCamera();
      setCameraError(null);
      setStarting(true);

      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== 'function'
      ) {
        setStarting(false);
        setCameraError(
          'المتصفح الحالي لا يدعم فتح الكاميرا المباشرة داخل الصفحة — يمكنك استخدام زر الكاميرا المباشر بالأسفل.'
        );
        return;
      }

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: requestedFacing },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
            audio: false,
          });
        } catch {
          // Fallback to any available camera if ideal facing mode is unavailable (e.g. desktop webcam)
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraReady(true);
      } catch (err) {
        const errName = (err as { name?: string })?.name ?? '';
        if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
          setCameraError(
            'لم يتم السماح بفتح الكاميرا. يرجى السماح بصلاحية الكاميرا من المتصفح أو استخدام زر كاميرا الهاتف بالأسفل.'
          );
        } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
          setCameraError(
            'لم يتم العثور على كاميرا متصلة بالجهاز. يمكنك استخدام كاميرا الهاتف لالتقاط الصورة.'
          );
        } else {
          setCameraError(
            'تعذر تشغيل الكاميرا المباشرة حالياً. يمكنك استخدام زر كاميرا الهاتف بالأسفل.'
          );
        }
      } finally {
        setStarting(false);
      }
    },
    [stopCamera]
  );

  useEffect(() => {
    if (!open) {
      stopCamera();
      setPreviewDataUrl(null);
      setCameraError(null);
      return;
    }

    const defaultFacing = MODE_CONFIG[mode].defaultFacing;
    setFacingMode(defaultFacing);
    setPreviewDataUrl(null);
    void startCamera(defaultFacing);

    return () => {
      stopCamera();
    };
  }, [open, mode, startCamera, stopCamera]);

  function handleSnapFrame() {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      setCameraError('يرجى الانتظار لحظة حتى تظهر صورة الكاميرا بوضوح.');
      return;
    }

    setCapturing(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('تعذر التقاط الصورة من الكاميرا.');
      }

      if (facingMode === 'user') {
        // Mirror horizontally to match the natural front-camera preview
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      const { dataUrl } = compressCanvasToDataUrl(canvas, 66000);
      stopCamera();
      setPreviewDataUrl(dataUrl);
    } catch (err) {
      setCameraError(err instanceof Error ? err.message : 'تعذر التقاط الصورة. حاول مرة أخرى.');
    } finally {
      setCapturing(false);
    }
  }

  async function handleNativeCameraFallback(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setCapturing(true);
    setCameraError(null);
    try {
      const { dataUrl } = await compressImageFileToDataUrl(file, 66000);
      stopCamera();
      setPreviewDataUrl(dataUrl);
    } catch (err) {
      setCameraError(err instanceof Error ? err.message : 'تعذر تجهيز الصورة الملتقطة.');
    } finally {
      setCapturing(false);
    }
  }

  function handleSwitchCamera() {
    const nextFacing = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(nextFacing);
    void startCamera(nextFacing);
  }

  function handleRetake() {
    setPreviewDataUrl(null);
    void startCamera(facingMode);
  }

  function handleConfirm() {
    if (!previewDataUrl) return;
    onCaptured(previewDataUrl);
    onClose();
  }

  if (!open) return null;

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 bg-[#13202C]/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={config.title}
    >
      <div className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-200 flex flex-col max-h-[94dvh]">
        {/* Header */}
        <div className="px-5 py-3.5 bg-gradient-to-l from-amber-50/90 via-white to-sky-50/60 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-100 border border-amber-200 text-[#C86D24] flex items-center justify-center shrink-0">
              {config.isFace ? (
                <ScanFace className="w-5 h-5" />
              ) : (
                <CreditCard className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-sm sm:text-base font-bold text-[#13202C] truncate">
                {config.title}
              </h3>
              <p className="text-[11px] text-slate-600 truncate">{config.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            aria-label="إغلاق الكاميرا"
            className="p-1.5 text-slate-500 hover:text-[#13202C] rounded-lg cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Camera / Preview Viewport */}
        <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto">
          <div className="relative w-full aspect-[4/3] rounded-xl overflow-hidden bg-slate-900 border border-slate-200 flex items-center justify-center">
            {previewDataUrl ? (
              <img
                src={previewDataUrl}
                alt="معاينة الصورة الملتقطة"
                className="w-full h-full object-contain bg-slate-950"
              />
            ) : (
              <>
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  autoPlay
                  className={`w-full h-full object-cover ${
                    facingMode === 'user' ? '-scale-x-100' : ''
                  }`}
                />

                {/* Framing Guide Overlay */}
                {cameraReady && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-5">
                    {config.isFace ? (
                      <div className="w-44 h-56 sm:w-48 sm:h-60 rounded-full border-2 border-dashed border-amber-300 shadow-[0_0_0_9999px_rgba(19,32,44,0.35)]" />
                    ) : (
                      <div className="w-[86%] aspect-[1.58/1] rounded-xl border-2 border-dashed border-amber-300 shadow-[0_0_0_9999px_rgba(19,32,44,0.35)]" />
                    )}
                  </div>
                )}

                {starting && (
                  <div className="absolute inset-0 bg-slate-900/80 text-white flex flex-col items-center justify-center gap-2 text-xs font-semibold">
                    <Camera className="w-7 h-7 text-amber-400 animate-pulse" />
                    <span>جاري تشغيل الكاميرا المباشرة...</span>
                  </div>
                )}

                {!starting && cameraError && (
                  <div className="absolute inset-0 bg-slate-50 text-slate-800 flex flex-col items-center justify-center text-center p-5 gap-2.5">
                    <AlertCircle className="w-8 h-8 text-[#C86D24]" />
                    <p className="text-xs font-semibold leading-relaxed max-w-xs">{cameraError}</p>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Guide Hint */}
          <div className="text-xs text-slate-600 bg-sky-50/70 border border-sky-200/80 rounded-xl px-3.5 py-2.5 text-center leading-relaxed">
            {previewDataUrl
              ? 'تأكد من وضوح الصورة وجودة الإضاءة قبل الاعتماد.'
              : config.guideHint}
          </div>

          {/* Controls */}
          {previewDataUrl ? (
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleConfirm}
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold rounded-xl transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>اعتماد هذه الصورة ✓</span>
              </button>
              <button
                type="button"
                onClick={handleRetake}
                className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-[#13202C] text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>إعادة التصوير</span>
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!cameraReady || capturing}
                  onClick={handleSnapFrame}
                  className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-sm font-bold rounded-xl disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  <span>{capturing ? 'جاري الالتقاط...' : 'التقاط الصورة الآن'}</span>
                </button>

                {cameraReady && (
                  <button
                    type="button"
                    onClick={handleSwitchCamera}
                    title="تبديل الكاميرا الأمامية / الخلفية"
                    className="inline-flex items-center justify-center gap-1.5 py-3 px-3.5 bg-slate-100 hover:bg-slate-200 text-[#13202C] text-xs font-bold rounded-xl transition-colors cursor-pointer"
                  >
                    <SwitchCamera className="w-4 h-4" />
                    <span className="hidden sm:inline">تبديل الكاميرا</span>
                  </button>
                )}
              </div>

              {/* Direct Native Mobile Camera Fallback if live stream is blocked or unavailable */}
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
                <span className="text-[11px] text-slate-500">
                  {cameraError
                    ? 'افتح كاميرا الهاتف مباشرة:'
                    : 'أو استخدم كاميرا الهاتف المباشرة:'}
                </span>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-amber-50 border border-slate-200 hover:border-[#C86D24] text-xs font-bold text-[#13202C] rounded-lg transition-colors cursor-pointer">
                  <Camera className="w-3.5 h-3.5 text-[#C86D24]" />
                  <span>فتح كاميرا الهاتف</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture={config.isFace ? 'user' : 'environment'}
                    onChange={handleNativeCameraFallback}
                    disabled={capturing}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
