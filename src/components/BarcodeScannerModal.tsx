import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Package,
  Plus,
  ScanBarcode,
  Search,
  X,
} from 'lucide-react';
import { PaymentMethod, Product, getCategoryName } from '../types';
import { matchesProductQuery } from '../utils/arabicSearch';
import { triggerHaptic } from '../utils/appExperience';
import { calculateFinalUnitPrice, formatEGP } from '../utils/pricing';

interface BarcodeScannerModalProps {
  open: boolean;
  onClose: () => void;
  products: Product[];
  paymentMethod: PaymentMethod;
  onSelectProduct: (product: Product) => void;
  onQuickAddProduct: (product: Product) => void;
  onApplySearchQuery: (query: string) => void;
}

interface DetectedBarcode {
  rawValue?: string;
}

interface BrowserBarcodeDetector {
  detect: (source: HTMLVideoElement) => Promise<DetectedBarcode[]>;
}

interface BarcodeDetectorConstructor {
  new (options?: { formats?: string[] }): BrowserBarcodeDetector;
}

export function BarcodeScannerModal({
  open,
  onClose,
  products,
  paymentMethod,
  onSelectProduct,
  onQuickAddProduct,
  onApplySearchQuery,
}: BarcodeScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);

  const [cameraStatus, setCameraStatus] = useState<'idle' | 'starting' | 'active' | 'error'>('idle');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [detectorSupported, setDetectorSupported] = useState<boolean>(true);
  const [scannedValue, setScannedValue] = useState<string>('');
  const [manualInput, setManualInput] = useState<string>('');
  const [justAddedId, setJustAddedId] = useState<string | null>(null);

  const stopCamera = useCallback(() => {
    if (scanTimerRef.current !== null) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => {
    if (!open) {
      stopCamera();
      setCameraStatus('idle');
      setCameraError(null);
      setScannedValue('');
      setManualInput('');
      return;
    }

    let cancelled = false;
    setCameraStatus('starting');
    setCameraError(null);

    const DetectorCtor = (
      window as unknown as { BarcodeDetector?: BarcodeDetectorConstructor }
    ).BarcodeDetector;
    const hasDetector = typeof DetectorCtor === 'function';
    setDetectorSupported(hasDetector);

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraStatus('error');
      setCameraError(
        'الكاميرا غير متاحة في هذا المتصفح. يمكنك إدخال رقم الباركود أو اسم المنتج يدوياً بالأسفل.'
      );
      return;
    }

    navigator.mediaDevices
      .getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
        setCameraStatus('active');

        if (hasDetector && DetectorCtor) {
          let detector: BrowserBarcodeDetector | null = null;
          try {
            detector = new DetectorCtor({
              formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'qr_code'],
            });
          } catch {
            try {
              detector = new DetectorCtor();
            } catch {
              detector = null;
            }
          }

          if (detector) {
            const activeDetector = detector;
            scanTimerRef.current = window.setInterval(() => {
              const video = videoRef.current;
              if (!video || video.readyState < 2) return;
              void activeDetector
                .detect(video)
                .then((codes) => {
                  const first = codes.find((c) => c.rawValue && c.rawValue.trim().length > 0);
                  if (first?.rawValue) {
                    const clean = first.rawValue.trim();
                    setScannedValue((prev) => {
                      if (prev !== clean) {
                        triggerHaptic('success');
                        setManualInput(clean);
                      }
                      return clean;
                    });
                  }
                })
                .catch(() => {});
            }, 320);
          }
        }
      })
      .catch(() => {
        if (cancelled) return;
        setCameraStatus('error');
        setCameraError(
          'تعذر تشغيل الكاميرا (تأكد من السماح بإذن الكاميرا). يمكنك البحث بإدخال رقم الباركود أو اسم المنتج يدوياً بالأسفل.'
        );
      });

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [open, stopCamera]);

  const activeQuery = (manualInput || scannedValue).trim();

  const matchedProducts = useMemo(() => {
    if (!activeQuery) return [];
    const lower = activeQuery.toLowerCase();
    return products
      .filter((p) => {
        if (p.id.toLowerCase() === lower || p.id.toLowerCase().includes(lower)) return true;
        if (p.imageUrl?.toLowerCase().includes(lower)) return true;
        return matchesProductQuery(p, activeQuery);
      })
      .slice(0, 6);
  }, [products, activeQuery]);

  if (!open) return null;

  function handleQuickAdd(product: Product) {
    if (product.stock <= 0) return;
    onQuickAddProduct(product);
    triggerHaptic('medium');
    setJustAddedId(product.id);
    window.setTimeout(() => {
      setJustAddedId((curr) => (curr === product.id ? null : curr));
    }, 1300);
  }

  function handleApplyToStoreSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!activeQuery) return;
    triggerHaptic('light');
    onApplySearchQuery(activeQuery);
    onClose();
  }

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label="ماسح الباركود السريع"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#13202C]/70 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xl max-h-[92dvh] flex flex-col"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#13202C] text-[#F59E0B] flex items-center justify-center shrink-0">
              <ScanBarcode className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#13202C]">
                ماسح الباركود السريع
              </h2>
              <p className="text-[11px] text-slate-500">
                وجّه الكاميرا لباركود أي منتج منزلي للعثور عليه وإضافته للسلة فوراً
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق الماسح"
            className="p-2 text-slate-500 hover:text-[#13202C] rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-5 space-y-4">
          {/* Live Camera Viewport */}
          <div className="relative aspect-[16/10] w-full rounded-xl overflow-hidden bg-[#0F1923] border border-slate-800 flex items-center justify-center">
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className={`w-full h-full object-cover ${cameraStatus === 'active' ? 'block' : 'hidden'}`}
            />

            {cameraStatus === 'active' && (
              <>
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="w-[74%] h-[54%] rounded-xl border-2 border-[#F59E0B]/90 shadow-[0_0_0_9999px_rgba(11,18,25,0.45)] relative">
                    <div className="absolute inset-x-3 top-1/2 -translate-y-1/2 h-0.5 bg-rose-500/90 animate-pulse" />
                  </div>
                </div>
                <div className="absolute bottom-2.5 inset-x-3 flex items-center justify-center">
                  <span className="px-3 py-1 rounded-full bg-[#13202C]/85 text-white text-[11px] font-semibold backdrop-blur-sm">
                    {detectorSupported
                      ? 'ضع الباركود داخل الإطار للمسح التلقائي...'
                      : 'الكاميرا تعمل — اكتب رقم الباركود الظاهر أسفل الخطوط بالأسفل'}
                  </span>
                </div>
              </>
            )}

            {cameraStatus === 'starting' && (
              <div className="text-center text-slate-300 space-y-2 p-4">
                <Camera className="w-8 h-8 mx-auto text-[#F59E0B] animate-pulse" />
                <div className="text-xs font-semibold">جاري تشغيل الكاميرا الخلفية...</div>
              </div>
            )}

            {cameraStatus === 'error' && (
              <div className="text-center text-slate-200 space-y-2 p-5 max-w-sm">
                <AlertCircle className="w-8 h-8 mx-auto text-amber-400" />
                <p className="text-xs leading-relaxed text-slate-300">{cameraError}</p>
              </div>
            )}
          </div>

          {scannedValue && (
            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
              <div className="flex items-center gap-2 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="truncate">
                  تم التقاط الكود: <strong className="font-mono-nums">{scannedValue}</strong>
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setScannedValue('');
                  setManualInput('');
                }}
                className="text-[11px] font-bold text-emerald-800 hover:underline shrink-0 cursor-pointer"
              >
                مسح جديد
              </button>
            </div>
          )}

          {/* Manual Barcode / Code Input */}
          <form onSubmit={handleApplyToStoreSearch} className="space-y-2">
            <label className="block text-xs font-bold text-[#13202C]">
              رقم الباركود أو اسم المنتج (مسح تلقائي أو إدخال يدوي)
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  placeholder="مثال: 6224007537916 أو اسم المنتج..."
                  className="w-full text-xs pr-9 pl-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
                />
              </div>
              <button
                type="submit"
                disabled={!activeQuery}
                className="px-4 py-2.5 bg-[#13202C] hover:bg-[#C86D24] text-white text-xs font-bold rounded-lg disabled:opacity-45 transition-colors whitespace-nowrap cursor-pointer"
              >
                بحث بالمتجر
              </button>
            </div>
          </form>

          {/* Matched Products */}
          {activeQuery && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#13202C]">نتائج المطابقة الفورية</span>
                <span className="font-mono-nums text-[#C86D24] font-bold">
                  {matchedProducts.length} منتج
                </span>
              </div>

              {matchedProducts.length === 0 ? (
                <div className="p-4 rounded-xl bg-[#F8F9FA] border border-slate-200 text-center space-y-1.5">
                  <Package className="w-6 h-6 text-slate-400 mx-auto" />
                  <div className="text-xs font-bold text-[#13202C]">
                    لم نجد منتجاً مطابقاً للكود «{activeQuery}»
                  </div>
                  <p className="text-[11px] text-slate-500">
                    جرّب كتابة أول كلمتين من اسم المنتج المكتوب على العبوة لإيجاده فوراً.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {matchedProducts.map((product) => {
                    const price = calculateFinalUnitPrice(product.basePrice, paymentMethod);
                    const isAdded = justAddedId === product.id;
                    return (
                      <div
                        key={product.id}
                        className="flex items-center gap-3 p-2.5 rounded-xl bg-[#F8F9FA] border border-slate-200 hover:border-[#C86D24] transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onSelectProduct(product);
                            onClose();
                          }}
                          className="flex items-center gap-3 min-w-0 flex-1 text-right cursor-pointer"
                        >
                          <img
                            src={product.imageUrl}
                            alt={product.name}
                            referrerPolicy="no-referrer"
                            className="w-12 h-12 rounded-lg object-cover bg-white border border-slate-200 shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold text-[#13202C] truncate">
                              {product.name}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate mt-0.5">
                              {getCategoryName(product.category)} · {product.unitLabel}
                            </div>
                            <div className="font-mono-nums text-xs font-extrabold text-[#C86D24] mt-0.5">
                              {formatEGP(price)}
                            </div>
                          </div>
                        </button>

                        <button
                          type="button"
                          disabled={product.stock <= 0}
                          onClick={() => handleQuickAdd(product)}
                          className={`inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-bold transition-colors shrink-0 cursor-pointer disabled:opacity-40 ${
                            isAdded
                              ? 'bg-emerald-600 text-white'
                              : 'bg-[#C86D24] hover:bg-[#AE5D1D] text-white'
                          }`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{isAdded ? 'أُضيف ✓' : 'أضف'}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
