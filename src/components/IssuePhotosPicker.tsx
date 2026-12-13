import React, { useRef, useState } from 'react';
import { Camera, ImagePlus, Loader2, Trash2, X, ZoomIn } from 'lucide-react';
import { compressImageFileToDataUrl } from '../utils/imageUpload';

const MAX_ISSUE_PHOTOS = 2;
const MAX_ISSUE_PHOTO_CHARS = 85000;

interface IssuePhotosPickerProps {
  photos: string[];
  onChange: (next: string[]) => void;
  label?: string;
  helperText?: string;
}

/**
 * Allows customers to attach up to 2 compressed photos of the breakdown/repair issue
 * (via camera or gallery) so supervisors and technicians can quote accurately and prepare spare parts.
 */
export const IssuePhotosPicker: React.FC<IssuePhotosPickerProps> = ({
  photos,
  onChange,
  label = 'إرفاق صور للعطل (اختياري — حتى صورتين)',
  helperText = 'صوّر العطل أو المشكلة ليساعد الإشراف والفني في التسعير الدقيق وتجهيز القطع اللازمة بسرعة.',
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const remaining = MAX_ISSUE_PHOTOS - photos.length;
    if (remaining <= 0) {
      setErrorMsg('الحد الأقصى هو صورتان فقط للطلب الواحد.');
      return;
    }

    const toProcess = files.slice(0, remaining);
    setCompressing(true);
    try {
      const added: string[] = [];
      for (const file of toProcess) {
        const { dataUrl } = await compressImageFileToDataUrl(file, MAX_ISSUE_PHOTO_CHARS);
        added.push(dataUrl);
      }
      onChange([...photos, ...added].slice(0, MAX_ISSUE_PHOTOS));
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'تعذر معالجة الصورة. يرجى اختيار صورة أخرى.'
      );
    } finally {
      setCompressing(false);
    }
  };

  const handleRemove = (index: number) => {
    setErrorMsg(null);
    onChange(photos.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-extrabold text-[#13202C] flex items-center gap-1.5">
          <Camera className="w-3.5 h-3.5 text-[#C86D24]" />
          <span>{label}</span>
        </label>
        <span className="text-[11px] font-bold text-slate-500 font-mono-nums">
          {photos.length}/{MAX_ISSUE_PHOTOS}
        </span>
      </div>

      <p className="text-[11px] text-slate-500 leading-relaxed">{helperText}</p>

      <div className="flex flex-wrap items-center gap-2.5">
        {photos.map((src, idx) => (
          <div
            key={idx}
            className="relative w-20 h-20 rounded-xl overflow-hidden border-2 border-slate-200 bg-slate-100 group shrink-0"
          >
            <img
              src={src}
              alt={`صورة العطل ${idx + 1}`}
              className="w-full h-full object-cover"
            />
            <button
              type="button"
              onClick={() => handleRemove(idx)}
              aria-label={`حذف صورة العطل ${idx + 1}`}
              className="absolute top-1 left-1 w-6 h-6 rounded-full bg-rose-600/90 hover:bg-rose-700 text-white flex items-center justify-center shadow-xs cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        ))}

        {photos.length < MAX_ISSUE_PHOTOS && (
          <button
            type="button"
            disabled={compressing}
            onClick={() => fileInputRef.current?.click()}
            className="h-20 px-4 rounded-xl border-2 border-dashed border-slate-300 hover:border-[#C86D24] bg-slate-50 hover:bg-amber-50/40 text-slate-600 hover:text-[#13202C] transition flex flex-col items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
          >
            {compressing ? (
              <>
                <Loader2 className="w-5 h-5 text-[#C86D24] animate-spin" />
                <span className="text-[10px] font-extrabold">جاري الضغط...</span>
              </>
            ) : (
              <>
                <ImagePlus className="w-5 h-5 text-[#C86D24]" />
                <span className="text-[11px] font-extrabold">
                  {photos.length === 0 ? 'إضافة صورة العطل' : 'إضافة صورة ثانية'}
                </span>
              </>
            )}
          </button>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={(e) => void handleFilesSelected(e)}
          className="hidden"
        />
      </div>

      {errorMsg && (
        <div className="text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1.5">
          {errorMsg}
        </div>
      )}
    </div>
  );
};

interface IssuePhotosGalleryProps {
  photos?: string[];
  title?: string;
  compact?: boolean;
}

/**
 * Displays attached issue photos as clean clickable thumbnails with an inline lightbox viewer.
 */
export const IssuePhotosGallery: React.FC<IssuePhotosGalleryProps> = ({
  photos,
  title = 'صور العطل المرفقة من العميل',
  compact = false,
}) => {
  const [previewSrc, setPreviewSrc] = useState<string | null>(null);

  if (!photos || photos.length === 0) return null;

  return (
    <>
      <div className="space-y-1.5">
        <div className="text-[11px] font-extrabold text-slate-600 flex items-center gap-1">
          <Camera className="w-3.5 h-3.5 text-[#C86D24]" />
          <span>
            {title} ({photos.length})
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {photos.map((src, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setPreviewSrc(src)}
              className={`relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100 group cursor-pointer shadow-2xs hover:border-[#C86D24] transition ${
                compact ? 'w-16 h-16' : 'w-20 h-20 sm:w-24 sm:h-24'
              }`}
              title="اضغط لتكبير الصورة"
            >
              <img
                src={src}
                alt={`صورة العطل ${idx + 1}`}
                className="w-full h-full object-cover"
              />
              <span className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition flex items-center justify-center">
                <ZoomIn className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 transition" />
              </span>
            </button>
          ))}
        </div>
      </div>

      {previewSrc && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewSrc(null)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-2xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl border border-slate-200"
          >
            <div className="flex items-center justify-between px-4 py-2.5 bg-[#13202C] text-white">
              <span className="text-xs font-extrabold">{title}</span>
              <button
                type="button"
                onClick={() => setPreviewSrc(null)}
                aria-label="إغلاق معاينة الصورة"
                className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-slate-900 flex items-center justify-center max-h-[75vh]">
              <img
                src={previewSrc}
                alt="معاينة صورة العطل"
                className="max-h-[75vh] max-w-full object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
};
