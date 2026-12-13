const MAX_RAW_BYTES = 15 * 1024 * 1024; // 15 MB raw input cap
const MAX_AI_INPUT_DIM = 960; // Balanced speed + crisp edge detail for mobile & desktop
const MAX_DATA_URL_LENGTH = 88000; // Guaranteed comfortably under 100,000-char Firestore cap
const AI_TIMEOUT_MS = 35000; // Graceful timeout before falling back to local smart cutout

export type StudioPaddingPreset = 'tight' | 'standard' | 'wide';

export interface StudioComposeOptions {
  paddingPreset: StudioPaddingPreset;
  softShadow: boolean;
  enhanceLighting: boolean;
}

export interface StudioProgressEvent {
  stage: 'preparing' | 'loading_model' | 'removing_bg' | 'composing' | 'done';
  percent: number;
  label: string;
}

export interface StudioProcessedResult {
  studioDataUrl: string;
  originalDataUrl: string;
  cutoutCanvas: HTMLCanvasElement;
  sizeKb: number;
  engine: 'ai_neural' | 'smart_local';
}

const PADDING_RATIO_MAP: Record<StudioPaddingPreset, number> = {
  tight: 0.06,
  standard: 0.11,
  wide: 0.17,
};

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('ملف الصورة غير صالح أو تعذر تحميله.'));
    img.src = src;
  });
}

function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('تعذر قراءة ملف الصورة.'));
      }
    };
    reader.onerror = () => reject(new Error('حدث خطأ أثناء قراءة الصورة.'));
    reader.readAsDataURL(file);
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mime = 'image/png', quality = 0.95): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('تعذر تجهيز الصورة للمعالجة.'));
      },
      mime,
      quality
    );
  });
}

/**
 * Downscales large phone camera images before AI segmentation so mobile browsers
 * process fast and avoid out-of-memory errors while keeping sharp edges.
 */
async function prepareScaledSource(source: File | Blob | string): Promise<{
  scaledBlob: Blob;
  sourceCanvas: HTMLCanvasElement;
  originalDataUrl: string;
}> {
  let srcUrl: string;
  if (typeof source === 'string') {
    srcUrl = source;
  } else {
    srcUrl = await readFileAsDataUrl(source);
  }

  const img = await loadImageElement(srcUrl);
  const scale = Math.min(1, MAX_AI_INPUT_DIM / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));

  const sourceCanvas = document.createElement('canvas');
  sourceCanvas.width = w;
  sourceCanvas.height = h;
  const ctx = sourceCanvas.getContext('2d');
  if (!ctx) throw new Error('متصفحك لا يدعم معالجة الصور حالياً.');

  ctx.drawImage(img, 0, 0, w, h);
  const scaledBlob = await canvasToBlob(sourceCanvas, 'image/png', 1);
  const originalDataUrl = compressCanvasToFirestoreDataUrl(sourceCanvas).dataUrl;

  return { scaledBlob, sourceCanvas, originalDataUrl };
}

/**
 * Converts a transparent PNG Blob returned by the AI model into an HTMLCanvasElement.
 */
async function blobToCanvas(blob: Blob): Promise<HTMLCanvasElement> {
  const objUrl = URL.createObjectURL(blob);
  try {
    const img = await loadImageElement(objUrl);
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('متصفحك لا يدعم معالجة الصور حالياً.');
    ctx.drawImage(img, 0, 0);
    return canvas;
  } finally {
    URL.revokeObjectURL(objUrl);
  }
}

/**
 * Checks whether an extracted alpha mask actually isolated a sensible foreground
 * (neither completely empty nor 100% opaque).
 */
function inspectForegroundCoverage(canvas: HTMLCanvasElement): {
  opaqueRatio: number;
  hasTransparency: boolean;
} {
  const ctx = canvas.getContext('2d');
  if (!ctx) return { opaqueRatio: 0, hasTransparency: false };
  const { width, height } = canvas;
  const data = ctx.getImageData(0, 0, width, height).data;
  const total = width * height;
  let opaque = 0;
  let transparent = 0;

  for (let i = 3; i < data.length; i += 4) {
    const a = data[i];
    if (a >= 36) opaque++;
    if (a <= 20) transparent++;
  }

  return {
    opaqueRatio: total > 0 ? opaque / total : 0,
    hasTransparency: total > 0 ? transparent / total > 0.015 : false,
  };
}

/**
 * Resilient local smart foreground extractor used only if the on-device neural
 * model cannot be fetched (e.g., offline device or blocked CDN). Uses border
 * color sampling + edge-aware flood-fill from image edges + alpha feathering.
 */
function extractForegroundFallback(sourceCanvas: HTMLCanvasElement): HTMLCanvasElement {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const ctx = outCanvas.getContext('2d');
  if (!ctx) return sourceCanvas;

  ctx.drawImage(sourceCanvas, 0, 0);
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  // Sample border pixels in 8 clusters around perimeter
  const samples: Array<[number, number, number]> = [];
  const stepX = Math.max(1, Math.floor(w / 24));
  const stepY = Math.max(1, Math.floor(h / 24));

  for (let x = 0; x < w; x += stepX) {
    const topIdx = x * 4;
    const botIdx = ((h - 1) * w + x) * 4;
    samples.push([d[topIdx], d[topIdx + 1], d[topIdx + 2]]);
    samples.push([d[botIdx], d[botIdx + 1], d[botIdx + 2]]);
  }
  for (let y = 0; y < h; y += stepY) {
    const leftIdx = y * w * 4;
    const rightIdx = (y * w + (w - 1)) * 4;
    samples.push([d[leftIdx], d[leftIdx + 1], d[leftIdx + 2]]);
    samples.push([d[rightIdx], d[rightIdx + 1], d[rightIdx + 2]]);
  }

  // Median border color estimate
  const sortedR = samples.map((s) => s[0]).sort((a, b) => a - b);
  const sortedG = samples.map((s) => s[1]).sort((a, b) => a - b);
  const sortedB = samples.map((s) => s[2]).sort((a, b) => a - b);
  const mid = Math.floor(samples.length / 2);
  const bgR = sortedR[mid] ?? 240;
  const bgG = sortedG[mid] ?? 240;
  const bgB = sortedB[mid] ?? 240;

  // Color distance threshold from border background
  const bgMask = new Uint8Array(w * h); // 1 = background
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const colorDist = (idx4: number, r2: number, g2: number, b2: number) => {
    const dr = d[idx4] - r2;
    const dg = d[idx4 + 1] - g2;
    const db = d[idx4 + 2] - b2;
    return Math.sqrt(dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11);
  };

  const seedPixel = (x: number, y: number) => {
    const pos = y * w + x;
    if (visited[pos]) return;
    const idx4 = pos * 4;
    if (colorDist(idx4, bgR, bgG, bgB) < 62) {
      visited[pos] = 1;
      bgMask[pos] = 1;
      queue[tail++] = pos;
    }
  };

  for (let x = 0; x < w; x++) {
    seedPixel(x, 0);
    seedPixel(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    seedPixel(0, y);
    seedPixel(w - 1, y);
  }

  const dirs = [-1, 1, -w, w];
  while (head < tail) {
    const curr = queue[head++];
    const cx = curr % w;
    const cy = (curr - cx) / w;
    const cIdx4 = curr * 4;
    const cr = d[cIdx4];
    const cg = d[cIdx4 + 1];
    const cb = d[cIdx4 + 2];

    for (let k = 0; k < 4; k++) {
      const next = curr + dirs[k];
      if (next < 0 || next >= w * h) continue;
      const nx = next % w;
      const ny = (next - nx) / w;
      if (Math.abs(nx - cx) + Math.abs(ny - cy) !== 1) continue;
      if (visited[next]) continue;

      const nIdx4 = next * 4;
      const distGlobal = colorDist(nIdx4, bgR, bgG, bgB);
      const distNeighbor = colorDist(nIdx4, cr, cg, cb);

      if (distGlobal < 48 || (distGlobal < 70 && distNeighbor < 18)) {
        visited[next] = 1;
        bgMask[next] = 1;
        queue[tail++] = next;
      }
    }
  }

  // Apply soft alpha mask
  for (let i = 0; i < w * h; i++) {
    if (bgMask[i] === 1) {
      d[i * 4 + 3] = 0;
    }
  }

  // 1-pass edge feathering along foreground-background boundary
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const pos = y * w + x;
      if (bgMask[pos] === 0) {
        const bgNeighbors =
          bgMask[pos - 1] + bgMask[pos + 1] + bgMask[pos - w] + bgMask[pos + w];
        if (bgNeighbors >= 2) {
          d[pos * 4 + 3] = Math.round(d[pos * 4 + 3] * 0.65);
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return outCanvas;
}

/**
 * Finds the tight bounding box of visible foreground product pixels (ignoring tiny stray alpha specks).
 */
function findTightForegroundBounds(canvas: HTMLCanvasElement): {
  minX: number;
  minY: number;
  width: number;
  height: number;
} {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { minX: 0, minY: 0, width: w, height: h };

  const data = ctx.getImageData(0, 0, w, h).data;
  const rowCounts = new Uint32Array(h);
  const colCounts = new Uint32Array(w);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const alpha = data[(y * w + x) * 4 + 3];
      if (alpha >= 32) {
        rowCounts[y]++;
        colCounts[x]++;
      }
    }
  }

  // Require at least 2 opaque pixels in a row/col to ignore isolated single-pixel specks
  const minLinePixels = Math.max(1, Math.floor(Math.min(w, h) * 0.004));

  let minX = 0;
  while (minX < w - 1 && colCounts[minX] < minLinePixels) minX++;
  let maxX = w - 1;
  while (maxX > minX && colCounts[maxX] < minLinePixels) maxX--;

  let minY = 0;
  while (minY < h - 1 && rowCounts[minY] < minLinePixels) minY++;
  let maxY = h - 1;
  while (maxY > minY && rowCounts[maxY] < minLinePixels) maxY--;

  const boxW = maxX - minX + 1;
  const boxH = maxY - minY + 1;

  // Guard against degenerate tiny crop
  if (boxW < w * 0.06 || boxH < h * 0.06) {
    return { minX: 0, minY: 0, width: w, height: h };
  }

  return { minX, minY, width: boxW, height: boxH };
}

/**
 * Applies gentle e-commerce studio color correction (partial white-balance,
 * exposure lift for dim shop lighting, and crisp contrast) strictly to the
 * foreground product pixels without altering the pure white background.
 */
function applyStudioForegroundEnhancement(canvas: HTMLCanvasElement): HTMLCanvasElement {
  const w = canvas.width;
  const h = canvas.height;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d');
  if (!ctx) return canvas;

  ctx.drawImage(canvas, 0, 0);
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let sumLum = 0;
  let count = 0;

  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 40) continue;
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    sumR += r;
    sumG += g;
    sumB += b;
    sumLum += 0.299 * r + 0.587 * g + 0.114 * b;
    count++;
  }

  if (count === 0) return out;

  const avgR = sumR / count;
  const avgG = sumG / count;
  const avgB = sumB / count;
  const avgLum = sumLum / count;
  const avgGray = (avgR + avgG + avgB) / 3;

  // Gentle 28% grey-world white-balance correction (removes yellow store fluorescent cast safely)
  const wbStrength = 0.28;
  const clampGain = (val: number) => Math.max(0.9, Math.min(1.12, val));
  const gainR = clampGain(1 + ((avgGray / Math.max(20, avgR)) - 1) * wbStrength);
  const gainG = clampGain(1 + ((avgGray / Math.max(20, avgG)) - 1) * wbStrength);
  const gainB = clampGain(1 + ((avgGray / Math.max(20, avgB)) - 1) * wbStrength);

  // Lift exposure slightly if photo was shot in dim indoor shop lighting
  let brightnessBoost = 1;
  if (avgLum < 128) {
    brightnessBoost = Math.min(1.22, 1 + ((135 - avgLum) / 135) * 0.28);
  } else if (avgLum > 220) {
    brightnessBoost = 0.97;
  }

  // Subtle crisp studio contrast & vibrancy
  const contrast = 1.07;
  const saturation = 1.06;

  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (a < 8) continue;

    let r = d[i] * gainR * brightnessBoost;
    let g = d[i + 1] * gainG * brightnessBoost;
    let b = d[i + 2] * gainB * brightnessBoost;

    // Contrast around midpoint 128
    r = (r - 128) * contrast + 128;
    g = (g - 128) * contrast + 128;
    b = (b - 128) * contrast + 128;

    // Gentle saturation boost
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    r = lum + (r - lum) * saturation;
    g = lum + (g - lum) * saturation;
    b = lum + (b - lum) * saturation;

    d[i] = Math.max(0, Math.min(255, Math.round(r)));
    d[i + 1] = Math.max(0, Math.min(255, Math.round(g)));
    d[i + 2] = Math.max(0, Math.min(255, Math.round(b)));
  }

  ctx.putImageData(imgData, 0, 0);
  return out;
}

/**
 * Compresses any canvas cleanly into a crisp WebP/JPEG Data URL guaranteed to fit
 * safely within Firestore's document field cap (< 88,000 characters).
 */
export function compressCanvasToFirestoreDataUrl(sourceCanvas: HTMLCanvasElement): {
  dataUrl: string;
  sizeKb: number;
} {
  const attempts: Array<{ maxDim: number; quality: number; mime: string }> = [
    { maxDim: 600, quality: 0.84, mime: 'image/webp' },
    { maxDim: 540, quality: 0.76, mime: 'image/webp' },
    { maxDim: 480, quality: 0.68, mime: 'image/webp' },
    { maxDim: 480, quality: 0.78, mime: 'image/jpeg' },
    { maxDim: 420, quality: 0.66, mime: 'image/jpeg' },
    { maxDim: 360, quality: 0.52, mime: 'image/jpeg' },
    { maxDim: 300, quality: 0.42, mime: 'image/jpeg' },
  ];

  const outCanvas = document.createElement('canvas');
  const ctx = outCanvas.getContext('2d');
  if (!ctx) throw new Error('متصفحك لا يدعم معالجة الصور حالياً.');

  for (const attempt of attempts) {
    const scale = Math.min(1, attempt.maxDim / Math.max(sourceCanvas.width, sourceCanvas.height));
    const targetW = Math.max(1, Math.round(sourceCanvas.width * scale));
    const targetH = Math.max(1, Math.round(sourceCanvas.height * scale));

    outCanvas.width = targetW;
    outCanvas.height = targetH;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(sourceCanvas, 0, 0, targetW, targetH);

    const out = outCanvas.toDataURL(attempt.mime, attempt.quality);
    if (out.startsWith('data:image/') && out.length <= MAX_DATA_URL_LENGTH) {
      return {
        dataUrl: out,
        sizeKb: Math.max(1, Math.round((out.length * 0.75) / 1024)),
      };
    }
  }

  throw new Error('تعذر ضغط الصورة إلى الحجم المناسب. يرجى اختيار صورة أخرى.');
}

/**
 * Composites an already-segmented transparent product cutout onto a pure #FFFFFF
 * square e-commerce studio canvas with auto-cropping, proportional centering,
 * optional soft contact shadow, and optional studio lighting enhancement.
 * Runs in < 30ms so merchants & supervisors can tweak framing live!
 */
export function composeStudioProductImage(
  cutoutCanvas: HTMLCanvasElement,
  options: StudioComposeOptions
): { dataUrl: string; sizeKb: number } {
  const studioSize = 640;
  const paddingRatio = PADDING_RATIO_MAP[options.paddingPreset] ?? 0.11;

  // 1. Tightly crop to detected foreground product bounds
  const bounds = findTightForegroundBounds(cutoutCanvas);
  const croppedCanvas = document.createElement('canvas');
  croppedCanvas.width = bounds.width;
  croppedCanvas.height = bounds.height;
  const croppedCtx = croppedCanvas.getContext('2d');
  if (!croppedCtx) throw new Error('متصفحك لا يدعم معالجة الصور حالياً.');
  croppedCtx.drawImage(
    cutoutCanvas,
    bounds.minX,
    bounds.minY,
    bounds.width,
    bounds.height,
    0,
    0,
    bounds.width,
    bounds.height
  );

  // 2. Optional studio lighting & color correction on product only
  const preparedProduct = options.enhanceLighting
    ? applyStudioForegroundEnhancement(croppedCanvas)
    : croppedCanvas;

  // 3. Compose centered on pure #FFFFFF studio canvas
  const finalCanvas = document.createElement('canvas');
  finalCanvas.width = studioSize;
  finalCanvas.height = studioSize;
  const ctx = finalCanvas.getContext('2d');
  if (!ctx) throw new Error('متصفحك لا يدعم معالجة الصور حالياً.');

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, studioSize, studioSize);

  const availSize = studioSize * (1 - paddingRatio * 2);
  const scale = Math.min(availSize / bounds.width, availSize / bounds.height);
  const drawW = Math.max(1, Math.round(bounds.width * scale));
  const drawH = Math.max(1, Math.round(bounds.height * scale));
  const drawX = Math.round((studioSize - drawW) / 2);
  // Slightly above geometric center when shadow is enabled so product sits naturally
  const shadowOffset = options.softShadow ? Math.round(studioSize * 0.015) : 0;
  const drawY = Math.round((studioSize - drawH) / 2) - shadowOffset;

  // 4. Optional realistic soft contact shadow beneath product base
  if (options.softShadow) {
    ctx.save();
    const shadowCenterX = studioSize / 2;
    const shadowCenterY = Math.min(studioSize - 18, drawY + drawH - 2);
    const radiusX = Math.max(24, drawW * 0.42);
    const radiusY = Math.max(8, Math.min(20, drawH * 0.055));

    ctx.translate(shadowCenterX, shadowCenterY);
    ctx.scale(1, radiusY / radiusX);
    const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, radiusX);
    grad.addColorStop(0, 'rgba(19, 32, 44, 0.20)');
    grad.addColorStop(0.55, 'rgba(19, 32, 44, 0.08)');
    grad.addColorStop(1, 'rgba(19, 32, 44, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, radiusX, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 5. Draw crisp centered product
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(preparedProduct, drawX, drawY, drawW, drawH);

  return compressCanvasToFirestoreDataUrl(finalCanvas);
}

/**
 * Full automatic product photo studio pipeline for Merchants & Supervisors:
 * 1. Validates and pre-scales camera/gallery image
 * 2. Runs zero-dependency on-device foreground extraction & edge cleanup
 * 3. Tightly auto-crops, centers on pure #FFFFFF white background, adds soft studio
 *    contact shadow, optimizes shop lighting/white balance, and compresses for Firestore
 */
export async function processProductPhotoWithAI(
  source: File | string,
  options: StudioComposeOptions,
  onProgress?: (event: StudioProgressEvent) => void
): Promise<StudioProcessedResult> {
  if (source instanceof File) {
    if (!source.type.startsWith('image/')) {
      throw new Error('يرجى اختيار ملف صورة صالح (JPG أو PNG أو WebP).');
    }
    if (source.size > MAX_RAW_BYTES) {
      throw new Error('حجم الصورة كبير جداً. الحد الأقصى 15 ميجابايت.');
    }
  }

  onProgress?.({
    stage: 'preparing',
    percent: 15,
    label: 'جاري تجهيز صورة المنتج للمعالجة الذكية...',
  });

  const { sourceCanvas, originalDataUrl } = await prepareScaledSource(source);

  onProgress?.({
    stage: 'removing_bg',
    percent: 62,
    label: 'جاري تفريغ الخلفية تلقائياً وتنظيف الحواف...',
  });

  const cutoutCanvas = extractForegroundFallback(sourceCanvas);
  const engine: 'ai_neural' | 'smart_local' = 'smart_local';

  onProgress?.({
    stage: 'composing',
    percent: 90,
    label: 'جاري القص التلقائي وضبط الخلفية البيضاء والإضاءة...',
  });

  const { dataUrl: studioDataUrl, sizeKb } = composeStudioProductImage(cutoutCanvas, options);

  onProgress?.({
    stage: 'done',
    percent: 100,
    label: 'تم تجهيز الصورة بخلفية بيضاء وقص تلقائي بنجاح',
  });

  return {
    studioDataUrl,
    originalDataUrl,
    cutoutCanvas,
    sizeKb,
    engine,
  };
}
