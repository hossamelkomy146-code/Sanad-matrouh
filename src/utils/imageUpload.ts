import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { auth, storage } from '../lib/firebase';

const MAX_RAW_BYTES = 15 * 1024 * 1024; // 15 MB raw input cap
const MAX_DATA_URL_LENGTH = 72000; // Leaner default keeps multi-photo Firestore docs fast and well under 1 MB
const FIRESTORE_SAFE_MEDIA_BUDGET_CHARS = 740000; // ~555 KB binary ceiling leaving ample headroom under 1 MB Firestore cap
const STORAGE_UPLOAD_TIMEOUT_MS = 3500;
const STORAGE_COOLDOWN_MS = 10 * 60 * 1000; // Avoid repeated delays if Firebase Storage is not enabled yet

const OWN_STORAGE_PREFIX =
  'https://firebasestorage.googleapis.com/v0/b/fresh-memory-6klwk.firebasestorage.app/o/';

let cachedWebpSupport: boolean | null = null;
let storageUnavailableUntil = 0;

/**
 * Checks whether an image string is either an inline Base64 data URL or a file
 * hosted in this project's Firebase Storage bucket.
 */
export function isUploadedImageUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  return (
    (value.startsWith('data:image/') && value.length >= 30) ||
    (value.startsWith(OWN_STORAGE_PREFIX) && value.length >= 60 && value.length <= 800)
  );
}

function dataUrlToBlob(dataUrl: string): Blob | null {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return null;
  const header = dataUrl.slice(0, commaIdx);
  const base64 = dataUrl.slice(commaIdx + 1);
  const mimeMatch = header.match(/^data:([^;]+);base64$/i);
  if (!mimeMatch) return null;

  const mime = mimeMatch[1];
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

/**
 * Attempts to upload a compressed image Data URL to Firebase Storage so Firestore
 * documents stay tiny (~140 bytes URL instead of ~70 KB Base64).
 *
 * If Firebase Storage is not enabled yet in the Firebase Console or times out,
 * sets a temporary cooldown and returns `null` so callers seamlessly fall back
 * to the compressed Base64 Data URL with zero disruption.
 */
export async function uploadDataUrlToFirebaseStorage(
  dataUrl: string,
  folder = 'media'
): Promise<string | null> {
  if (!storage || !auth.currentUser?.uid) return null;
  if (Date.now() < storageUnavailableUntil) return null;

  const blob = dataUrlToBlob(dataUrl);
  if (!blob) return null;

  const safeFolder = folder.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'media';
  const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
  const rand = Math.random().toString(36).slice(2, 10);
  const objectPath = `uploads/${safeFolder}/${auth.currentUser.uid}/${Date.now()}_${rand}.${ext}`;
  const storageRef = ref(storage, objectPath);

  let timerId: ReturnType<typeof setTimeout> | null = null;
  try {
    const uploadPromise = (async () => {
      const snap = await uploadBytes(storageRef, blob, {
        contentType: blob.type,
        cacheControl: 'public, max-age=31536000, immutable',
      });
      return await getDownloadURL(snap.ref);
    })();

    const timeoutPromise = new Promise<null>((resolve) => {
      timerId = setTimeout(() => resolve(null), STORAGE_UPLOAD_TIMEOUT_MS);
    });

    const url = await Promise.race([uploadPromise, timeoutPromise]);
    if (url && url.startsWith(OWN_STORAGE_PREFIX) && url.length <= 800) {
      return url;
    }

    storageUnavailableUntil = Date.now() + STORAGE_COOLDOWN_MS;
    return null;
  } catch {
    storageUnavailableUntil = Date.now() + STORAGE_COOLDOWN_MS;
    return null;
  } finally {
    if (timerId !== null) clearTimeout(timerId);
  }
}

/**
 * Detects whether the current browser actually encodes `image/webp` via Canvas
 * (prevents silent fallback to oversized `image/png` on older Safari/WebViews).
 */
function supportsWebpEncoding(): boolean {
  if (cachedWebpSupport !== null) return cachedWebpSupport;
  try {
    const probe = document.createElement('canvas');
    probe.width = 2;
    probe.height = 2;
    cachedWebpSupport = probe.toDataURL('image/webp', 0.5).startsWith('data:image/webp');
  } catch {
    cachedWebpSupport = false;
  }
  return cachedWebpSupport;
}

/**
 * Verifies that a set of embedded Data URLs / Storage URLs fits safely within Firestore's
 * 1 MB document limit (leaving room for document metadata and fields).
 */
export function assertFirestoreMediaBudget(
  dataUrls: ReadonlyArray<string | null | undefined>,
  maxTotalChars = FIRESTORE_SAFE_MEDIA_BUDGET_CHARS
): { totalChars: number; totalKb: number } {
  const totalChars = dataUrls.reduce((sum, u) => sum + (typeof u === 'string' ? u.length : 0), 0);
  if (totalChars > maxTotalChars) {
    throw new Error(
      'إجمالي حجم الصور والمرفقات كبير جداً لهذا الطلب. يرجى تقليل عدد الصور أو اختيار ملف أصغر.'
    );
  }
  return {
    totalChars,
    totalKb: Math.max(1, Math.round((totalChars * 0.75) / 1024)),
  };
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('تعذر قراءة ملف الصورة.'));
      }
    };
    reader.onerror = () => reject(new Error('حدث خطأ أثناء قراءة الصورة من الجهاز.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('ملف الصورة غير صالح أو تالف.'));
    img.src = src;
  });
}

function encodeCanvasAttempts(
  source: HTMLCanvasElement | HTMLImageElement,
  sourceWidth: number,
  sourceHeight: number,
  attempts: Array<{ maxDim: number; quality: number; mime: 'image/webp' | 'image/jpeg' }>,
  maxDataUrlLength: number,
  bgColor: string
): { dataUrl: string; sizeKb: number } | null {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('متصفحك لا يدعم معالجة الصور حالياً.');
  }

  const canWebp = supportsWebpEncoding();

  for (const attempt of attempts) {
    if (attempt.mime === 'image/webp' && !canWebp) continue;

    const scale = Math.min(1, attempt.maxDim / Math.max(sourceWidth, sourceHeight));
    const targetW = Math.max(1, Math.round(sourceWidth * scale));
    const targetH = Math.max(1, Math.round(sourceHeight * scale));

    canvas.width = targetW;
    canvas.height = targetH;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(source, 0, 0, targetW, targetH);

    const out = canvas.toDataURL(attempt.mime, attempt.quality);
    if (out.startsWith(`data:${attempt.mime}`) && out.length <= maxDataUrlLength) {
      return {
        dataUrl: out,
        sizeKb: Math.max(1, Math.round((out.length * 0.75) / 1024)),
      };
    }
  }

  return null;
}

/**
 * Compresses an HTMLCanvasElement (e.g. from a live camera frame) into a lightweight
 * Data URL strictly bounded by `maxDataUrlLength` so multi-photo verification docs
 * remain comfortably within Firestore's document size limits.
 */
export function compressCanvasToDataUrl(
  sourceCanvas: HTMLCanvasElement,
  maxDataUrlLength = MAX_DATA_URL_LENGTH
): { dataUrl: string; sizeKb: number } {
  const attempts: Array<{ maxDim: number; quality: number; mime: 'image/webp' | 'image/jpeg' }> = [
    { maxDim: 500, quality: 0.72, mime: 'image/webp' },
    { maxDim: 440, quality: 0.62, mime: 'image/webp' },
    { maxDim: 380, quality: 0.52, mime: 'image/webp' },
    { maxDim: 400, quality: 0.68, mime: 'image/jpeg' },
    { maxDim: 340, quality: 0.54, mime: 'image/jpeg' },
    { maxDim: 280, quality: 0.44, mime: 'image/jpeg' },
    { maxDim: 220, quality: 0.36, mime: 'image/jpeg' },
  ];

  const encoded = encodeCanvasAttempts(
    sourceCanvas,
    sourceCanvas.width,
    sourceCanvas.height,
    attempts,
    maxDataUrlLength,
    '#FFFFFF'
  );
  if (encoded) return encoded;

  throw new Error('تعذر ضغط الصورة إلى الحجم المناسب. يرجى إعادة الالتقاط.');
}

/**
 * Compresses an uploaded image from phone camera, gallery, or desktop into a crisp,
 * lightweight WebP/JPEG image, automatically uploading it to Firebase Storage when
 * available and falling back transparently to a compact Base64 Data URL otherwise.
 */
export async function compressImageFileToDataUrl(
  file: File,
  maxDataUrlLength = MAX_DATA_URL_LENGTH,
  folder = 'media'
): Promise<{
  dataUrl: string;
  sizeKb: number;
}> {
  if (!file.type.startsWith('image/')) {
    throw new Error('يرجى اختيار ملف صورة صالح (JPG أو PNG أو WebP).');
  }
  if (file.size > MAX_RAW_BYTES) {
    throw new Error('حجم الصورة كبير جداً. الحد الأقصى 15 ميجابايت.');
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImage(rawDataUrl);

  const attempts: Array<{ maxDim: number; quality: number; mime: 'image/webp' | 'image/jpeg' }> = [
    { maxDim: 500, quality: 0.74, mime: 'image/webp' },
    { maxDim: 440, quality: 0.64, mime: 'image/webp' },
    { maxDim: 380, quality: 0.54, mime: 'image/webp' },
    { maxDim: 420, quality: 0.68, mime: 'image/jpeg' },
    { maxDim: 360, quality: 0.54, mime: 'image/jpeg' },
    { maxDim: 300, quality: 0.44, mime: 'image/jpeg' },
    { maxDim: 240, quality: 0.36, mime: 'image/jpeg' },
  ];

  const encoded = encodeCanvasAttempts(
    img,
    img.width,
    img.height,
    attempts,
    maxDataUrlLength,
    '#FFFFFF'
  );
  if (encoded) {
    const storageUrl = await uploadDataUrlToFirebaseStorage(encoded.dataUrl, folder);
    return {
      dataUrl: storageUrl || encoded.dataUrl,
      sizeKb: encoded.sizeKb,
    };
  }

  throw new Error('تعذر ضغط الصورة إلى الحجم المناسب. يرجى اختيار صورة أخرى.');
}

/**
 * Compresses a wide hero banner/poster image while preserving crisp detail for 16:9
 * storefront slides, automatically uploading to Firebase Storage when enabled and
 * falling back to a bounded Data URL otherwise.
 */
export async function compressBannerImageToDataUrl(
  file: File,
  maxDataUrlLength = 200000
): Promise<{
  dataUrl: string;
  sizeKb: number;
}> {
  if (!file.type.startsWith('image/')) {
    throw new Error('يرجى اختيار ملف صورة صالح (JPG أو PNG أو WebP).');
  }
  if (file.size > MAX_RAW_BYTES) {
    throw new Error('حجم الصورة كبير جداً. الحد الأقصى 15 ميجابايت.');
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImage(rawDataUrl);

  const attempts: Array<{ maxDim: number; quality: number; mime: 'image/webp' | 'image/jpeg' }> = [
    { maxDim: 1160, quality: 0.76, mime: 'image/webp' },
    { maxDim: 1020, quality: 0.68, mime: 'image/webp' },
    { maxDim: 900, quality: 0.62, mime: 'image/webp' },
    { maxDim: 1020, quality: 0.72, mime: 'image/jpeg' },
    { maxDim: 880, quality: 0.64, mime: 'image/jpeg' },
    { maxDim: 760, quality: 0.58, mime: 'image/jpeg' },
    { maxDim: 640, quality: 0.5, mime: 'image/jpeg' },
  ];

  const encoded = encodeCanvasAttempts(
    img,
    img.width,
    img.height,
    attempts,
    maxDataUrlLength,
    '#F7F4EE'
  );
  if (encoded) {
    const storageUrl = await uploadDataUrlToFirebaseStorage(encoded.dataUrl, 'banners');
    return {
      dataUrl: storageUrl || encoded.dataUrl,
      sizeKb: encoded.sizeKb,
    };
  }

  throw new Error('تعذر ضغط صورة السلايد للحجم المناسب. يرجى اختيار صورة أصغر أو بدقة أقل.');
}
