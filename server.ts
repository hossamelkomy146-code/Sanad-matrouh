import 'dotenv/config';
import compression from 'compression';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import path from 'path';

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const IS_PROD =
  process.env.NODE_ENV === 'production' ||
  (fs.existsSync(path.resolve(process.cwd(), 'dist', 'index.html')) &&
    !fs.existsSync(path.resolve(process.cwd(), 'node_modules', 'vite')));

function getGeminiApiKey(): string | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return apiKey;
}

interface SmartCartItemInput {
  id: string;
  name: string;
  category: string;
  categoryName: string;
  unitLabel?: string;
  priceEgp: number;
  quantity: number;
}

interface SmartCandidateInput {
  id: string;
  name: string;
  category: string;
  categoryName: string;
  unitLabel?: string;
  priceEgp: number;
  isOffer?: boolean;
}

interface SmartRewardHintInput {
  freeShippingUnlocked?: boolean;
  extraDiscountUnlocked?: boolean;
  remainingForFreeShippingEgp?: number;
  remainingForFreeShippingUnits?: number;
  remainingForExtraDiscountEgp?: number;
  remainingForExtraDiscountUnits?: number;
}

interface SmartSuggestionResult {
  productId: string;
  reason: string;
  pairingTag: string;
}

interface SmartAssistantPayload {
  headline: string;
  bundleTip: string;
  suggestions: SmartSuggestionResult[];
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);
}

function sanitizePositiveNumber(value: unknown, fallback = 0): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.round(n * 100) / 100;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractErrorStatus(err: unknown): { status: number; code: string; message: string } {
  const anyErr = err as {
    status?: number;
    code?: number | string;
    message?: string;
    error?: { code?: number; status?: string; message?: string };
  } | null;

  const status =
    typeof anyErr?.status === 'number'
      ? anyErr.status
      : typeof anyErr?.error?.code === 'number'
        ? anyErr.error.code
        : typeof anyErr?.code === 'number'
          ? anyErr.code
          : 500;

  const code =
    typeof anyErr?.error?.status === 'string'
      ? anyErr.error.status
      : typeof anyErr?.code === 'string'
        ? anyErr.code
        : '';

  const message = anyErr?.error?.message || anyErr?.message || 'Unknown Gemini API error';
  return { status, code, message };
}

async function generateSmartSuggestionsWithRetry(
  apiKey: string,
  prompt: string,
  systemInstruction: string
): Promise<string> {
  const maxAttempts = 3;
  let lastError: unknown;
  const endpoint =
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

  const requestBody = {
    systemInstruction: {
      parts: [{ text: systemInstruction }],
    },
    contents: [
      {
        role: 'user',
        parts: [{ text: prompt }],
      },
    ],
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: 'OBJECT',
        properties: {
          headline: {
            type: 'STRING',
            description:
              'جملة ترحيبية قصيرة جداً وودودة بالعربية (أو الإنجليزية حسب لغة الطلب) تشرح فكرة الاقتراحات بناءً على سلة العميل (حتى 14 كلمة).',
          },
          bundleTip: {
            type: 'STRING',
            description:
              'نصيحة قصيرة لتشجيع العميل على إكمال السلة أو الاستفادة من خصم 40 ج.م الفوري أو الخصم الإضافي أو توفير مشوار (حتى 18 كلمة). لا تعد أبداً بشحن مجاني لأن مصاريف التوصيل ثابتة.',
          },
          suggestions: {
            type: 'ARRAY',
            description: 'قائمة من 3 إلى 4 منتجات مكملة مختارة حصراً من قائمة المرشحين المتاحة.',
            items: {
              type: 'OBJECT',
              properties: {
                productId: {
                  type: 'STRING',
                  description: 'المعرّف الدقيق (id) للمنتج من قائمة المرشحين فقط دون تعديل.',
                },
                reason: {
                  type: 'STRING',
                  description:
                    'سبب مقنع ومباشر يربط هذا المنتج بأصناف السلة الحالية (حتى 12 كلمة).',
                },
                pairingTag: {
                  type: 'STRING',
                  description:
                    'وسم قصير من كلمتين إلى 3 كلمات مثل: مكمل للطبخ، نظافة المطبخ، يقرّبك لخصم 40 ج.م، وجبة متكاملة.',
                },
              },
              required: ['productId', 'reason', 'pairingTag'],
            },
          },
        },
        required: ['headline', 'bundleTip', 'suggestions'],
      },
    },
  };

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
          'User-Agent': 'aistudio-build',
        },
        body: JSON.stringify(requestBody),
      });

      const data = (await resp.json().catch(() => null)) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        error?: { code?: number; status?: string; message?: string };
      } | null;

      if (!resp.ok) {
        const errObj = Object.assign(
          new Error(data?.error?.message || `Gemini HTTP ${resp.status}`),
          { status: resp.status, error: data?.error }
        );
        throw errObj;
      }

      const text = (data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '').trim();
      if (!text) {
        throw new Error('Empty response from Gemini');
      }
      return text;
    } catch (err) {
      lastError = err;
      const { status } = extractErrorStatus(err);
      const isTransient = status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
      if (!isTransient || attempt === maxAttempts) {
        throw err;
      }
      await sleep(350 * Math.pow(2, attempt - 1));
    }
  }

  throw lastError;
}

const RATE_LIMIT_MINUTE_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_HOUR_WINDOW_MS = 60 * 60 * 1000;
const RATE_LIMIT_MAX_PER_MINUTE = 15;
const RATE_LIMIT_MAX_PER_HOUR = 60;
const RATE_LIMIT_MAX_TRACKED_KEYS = 5000;

interface RateLimitBucket {
  minuteHits: number[];
  hourHits: number[];
  lastSeen: number;
}

const assistantRateBuckets = new Map<string, RateLimitBucket>();

function extractClientKey(req: express.Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    const firstHop = forwarded.split(',')[0]?.trim();
    if (firstHop) return firstHop.slice(0, 64);
  }
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  return String(ip).slice(0, 64);
}

function pruneRateBuckets(nowMs: number): void {
  if (assistantRateBuckets.size === 0) return;
  for (const [key, bucket] of assistantRateBuckets.entries()) {
    if (nowMs - bucket.lastSeen > RATE_LIMIT_HOUR_WINDOW_MS) {
      assistantRateBuckets.delete(key);
    }
  }
  if (assistantRateBuckets.size > RATE_LIMIT_MAX_TRACKED_KEYS) {
    const oldest = Array.from(assistantRateBuckets.entries())
      .sort((a, b) => a[1].lastSeen - b[1].lastSeen)
      .slice(0, assistantRateBuckets.size - RATE_LIMIT_MAX_TRACKED_KEYS);
    for (const [key] of oldest) {
      assistantRateBuckets.delete(key);
    }
  }
}

function checkAssistantRateLimit(
  req: express.Request,
  authenticatedUid?: string
): { allowed: boolean; retryAfterSec: number } {
  const nowMs = Date.now();
  const key = authenticatedUid ? `uid:${authenticatedUid}` : `ip:${extractClientKey(req)}`;
  let bucket = assistantRateBuckets.get(key);
  if (!bucket) {
    if (assistantRateBuckets.size >= RATE_LIMIT_MAX_TRACKED_KEYS) {
      pruneRateBuckets(nowMs);
    }
    bucket = { minuteHits: [], hourHits: [], lastSeen: nowMs };
    assistantRateBuckets.set(key, bucket);
  }

  bucket.minuteHits = bucket.minuteHits.filter((ts) => nowMs - ts < RATE_LIMIT_MINUTE_WINDOW_MS);
  bucket.hourHits = bucket.hourHits.filter((ts) => nowMs - ts < RATE_LIMIT_HOUR_WINDOW_MS);
  bucket.lastSeen = nowMs;

  if (bucket.minuteHits.length >= RATE_LIMIT_MAX_PER_MINUTE) {
    const oldestMinuteHit = bucket.minuteHits[0] ?? nowMs;
    const retryAfterSec = Math.max(
      1,
      Math.ceil((RATE_LIMIT_MINUTE_WINDOW_MS - (nowMs - oldestMinuteHit)) / 1000)
    );
    return { allowed: false, retryAfterSec };
  }

  if (bucket.hourHits.length >= RATE_LIMIT_MAX_PER_HOUR) {
    const oldestHourHit = bucket.hourHits[0] ?? nowMs;
    const retryAfterSec = Math.max(
      1,
      Math.ceil((RATE_LIMIT_HOUR_WINDOW_MS - (nowMs - oldestHourHit)) / 1000)
    );
    return { allowed: false, retryAfterSec };
  }

  bucket.minuteHits.push(nowMs);
  bucket.hourHits.push(nowMs);
  return { allowed: true, retryAfterSec: 0 };
}

setInterval(() => pruneRateBuckets(Date.now()), 5 * 60 * 1000).unref();

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(compression({ threshold: 1024 }));
  app.use(express.json({ limit: '512kb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=(self)');
    if (IS_PROD) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/smart-cart-assistant', async (req, res) => {
    const authCheck = await verifyFirebaseIdToken(req.headers.authorization, false);
    if ('error' in authCheck) {
      res.status(401).json({
        error: authCheck.error,
        messageAr: 'يلزم تسجيل الدخول بحسابك أولاً لاستخدام مساعد سند الذكي.',
        messageEn: 'Please sign in to your account to use Sanad Smart Assistant.',
      });
      return;
    }

    const rate = checkAssistantRateLimit(req, authCheck.uid);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      res.status(429).json({
        error: 'RATE_LIMIT_EXCEEDED',
        retryAfterSec: rate.retryAfterSec,
        messageAr: `تم إرسال عدد كبير من الطلبات لمساعد سند الذكي. يرجى الانتظار ${rate.retryAfterSec} ثانية ثم المحاولة مجدداً.`,
        messageEn: `Too many Smart Assistant requests. Please wait ${rate.retryAfterSec} seconds and try again.`,
      });
      return;
    }

    const geminiApiKey = getGeminiApiKey();
    if (!geminiApiKey) {
      res.status(503).json({
        error: 'GEMINI_KEY_MISSING',
        messageAr:
          'مفتاح Gemini API غير مُفعّل حالياً في إعدادات التطبيق (Settings > Secrets).',
        messageEn:
          'Gemini API key is not configured in Settings > Secrets.',
      });
      return;
    }

    const body = req.body as {
      cartItems?: unknown;
      candidateProducts?: unknown;
      rewardHint?: unknown;
      focusMode?: unknown;
      customAsk?: unknown;
      lang?: unknown;
    } | null;

    if (!body || !Array.isArray(body.cartItems) || !Array.isArray(body.candidateProducts)) {
      res.status(400).json({
        error: 'INVALID_PAYLOAD',
        messageAr: 'بيانات السلة غير مكتملة لتحليل الاقتراحات.',
        messageEn: 'Invalid cart payload.',
      });
      return;
    }

    const cartItems: SmartCartItemInput[] = body.cartItems
      .slice(0, 30)
      .map((item) => {
        const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
        return {
          id: sanitizeText(obj.id, 80),
          name: sanitizeText(obj.name, 140),
          category: sanitizeText(obj.category, 60),
          categoryName: sanitizeText(obj.categoryName, 80),
          unitLabel: sanitizeText(obj.unitLabel, 40),
          priceEgp: sanitizePositiveNumber(obj.priceEgp, 0),
          quantity: Math.max(1, Math.min(99, Math.round(sanitizePositiveNumber(obj.quantity, 1)))),
        };
      })
      .filter((i) => i.id && i.name);

    const cartIdSet = new Set(cartItems.map((i) => i.id));

    const candidateProducts: SmartCandidateInput[] = body.candidateProducts
      .slice(0, 80)
      .map((item) => {
        const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
        return {
          id: sanitizeText(obj.id, 80),
          name: sanitizeText(obj.name, 140),
          category: sanitizeText(obj.category, 60),
          categoryName: sanitizeText(obj.categoryName, 80),
          unitLabel: sanitizeText(obj.unitLabel, 40),
          priceEgp: sanitizePositiveNumber(obj.priceEgp, 0),
          isOffer: Boolean(obj.isOffer),
        };
      })
      .filter((p) => p.id && p.name && !cartIdSet.has(p.id));

    if (cartItems.length === 0 || candidateProducts.length === 0) {
      res.status(400).json({
        error: 'INSUFFICIENT_ITEMS',
        messageAr: 'أضف منتجاً واحداً على الأقل في السلة ليقترح لك مساعد سند مكملات مناسبة.',
        messageEn: 'Add at least one item to your cart to get smart suggestions.',
      });
      return;
    }

    const lang = body.lang === 'en' ? 'en' : 'ar';
    const focusMode = sanitizeText(body.focusMode, 40) || 'auto';
    const customAsk = sanitizeText(body.customAsk, 160);
    const rewardObj = (
      body.rewardHint && typeof body.rewardHint === 'object' ? body.rewardHint : {}
    ) as SmartRewardHintInput;

    const rewardSummaryLines: string[] = [];
    if (rewardObj.freeShippingUnlocked === false) {
      const remEgp = sanitizePositiveNumber(rewardObj.remainingForFreeShippingEgp, 0);
      const remUnits = Math.round(sanitizePositiveNumber(rewardObj.remainingForFreeShippingUnits, 0));
      if (remEgp > 0 || remUnits > 0) {
        rewardSummaryLines.push(
          `المتبقي لتفعيل الخصم الفوري 40 ج.م على السلة: ${remEgp} ج.م أو ${remUnits} صنف.`
        );
      }
    } else if (rewardObj.extraDiscountUnlocked === false) {
      const remEgp = sanitizePositiveNumber(rewardObj.remainingForExtraDiscountEgp, 0);
      const remUnits = Math.round(sanitizePositiveNumber(rewardObj.remainingForExtraDiscountUnits, 0));
      if (remEgp > 0 || remUnits > 0) {
        rewardSummaryLines.push(
          `خصم 40 ج.م الفوري مُفعّل، والمتبقي لتفعيل الخصم الإضافي 3%: ${remEgp} ج.م أو ${remUnits} صنف.`
        );
      }
    }

    const focusInstruction =
      focusMode === 'cleaning'
        ? 'ركّز بشكل أساسي على اقتراح المنظفات والورقيات ومستلزمات نظافة المطبخ والمنزل المكملة لمشتريات العميل.'
        : focusMode === 'reward'
          ? 'ركّز على اختيار مكملات عملية وبأسعار مناسبة تساعد العميل على إكمال شرط الخصم الفوري 40 ج.م أو الخصم الإضافي 3% بسهولة (بدون الوعد بشحن مجاني لأن التوصيل له رسوم منفصلة).'
          : 'اختر أذكى 3 إلى 4 منتجات مكملة ومتنوعة لرفع قيمة الطلب بذكاء (مثلاً: إذا كانت السلة تحتوي على أطعمة أو خضار أو لحوم أو بقالة، اقترح منظفات المطبخ/الأطباق أو الورقيات أو التوابل والمشروبات المكملة؛ وإذا كانت تحتوي على منظفات اقترح منتجات عناية شخصية أو بقالة يومية).';

    const systemInstruction =
      lang === 'en'
        ? [
            'You are "Sanad Smart Assistant", a helpful e-commerce shopping assistant for Sanad store in Marsa Matrouh, Egypt.',
            'Your goal is to recommend 3 to 4 genuinely complementary, cross-category products from the provided candidate catalog to increase average order value naturally (for example, recommending dish soap, kitchen wipes, or detergents when buying food/groceries, or spices/drinks with meat/meals).',
            'STRICT RULES:',
            '1) ONLY return productId values that exist verbatim in the candidateProducts list.',
            '2) NEVER duplicate productId values and NEVER pick items already in cartItems.',
            '3) Keep headline (<=14 words), bundleTip (<=18 words), reason (<=12 words), and pairingTag (2-3 words) crisp, natural, and persuasive in English.',
          ].join('\n')
        : [
            'أنت «مساعد سند الذكي»، مساعد التسوق الذكي داخل متجر سند في مرسى مطروح.',
            'مهمتك اقتراح 3 إلى 4 منتجات مكملة وذكية حصراً من قائمة المنتجات المرشحة المتاحة لرفع متوسط قيمة الطلب بشكل طبيعي ومفيد للعميل (مثلاً: إذا كان العميل يشتري أطعمة أو بقالة أو خضروات أو لحوم، اقترح منظفات المطبخ أو سائل الأطباق أو المناديل والورقيات أو التوابل والمشروبات المكملة؛ وإذا اشترى وجبات اقترح مشروبات أو حلويات أو مناديل؛ وإذا اشترى منظفات اقترح منتجات عناية أو بقالة يومية).',
            'قواعد صارمة:',
            '1) اختر فقط معرّفات (productId) موجودة حرفياً في قائمة candidateProducts.',
            '2) لا تكرر أي منتج ولا تقترح أي صنف موجود بالفعل في السلة.',
            '3) اكتب بلغة عربية مصرية مهذبة ومباشرة ومختصرة جداً: عنوان (headline) حتى 14 كلمة، نصيحة (bundleTip) حتى 18 كلمة، سبب الاقتراح (reason) حتى 12 كلمة، ووسم (pairingTag) من 2 إلى 3 كلمات.',
          ].join('\n');

    const prompt = JSON.stringify({
      cartItems,
      rewardContext: rewardSummaryLines.join(' ') || 'لا يوجد شرط متبقي حالياً',
      focusInstruction,
      customerQuestion: customAsk || undefined,
      candidateProducts,
    });

    try {
      const rawJson = await generateSmartSuggestionsWithRetry(geminiApiKey, prompt, systemInstruction);
      const parsed = JSON.parse(rawJson) as Partial<SmartAssistantPayload>;
      const validCandidateIds = new Set(candidateProducts.map((p) => p.id));
      const seenIds = new Set<string>();

      const cleanSuggestions: SmartSuggestionResult[] = Array.isArray(parsed.suggestions)
        ? parsed.suggestions
            .filter((s): s is SmartSuggestionResult => {
              if (!s || typeof s.productId !== 'string') return false;
              const pid = s.productId.trim();
              if (!validCandidateIds.has(pid) || seenIds.has(pid)) return false;
              seenIds.add(pid);
              return true;
            })
            .slice(0, 4)
            .map((s) => ({
              productId: s.productId.trim(),
              reason: sanitizeText(s.reason, 140),
              pairingTag: sanitizeText(s.pairingTag, 40),
            }))
        : [];

      res.json({
        headline:
          sanitizeText(parsed.headline, 180) ||
          (lang === 'en'
            ? 'Smart picks that pair with your cart:'
            : 'ترشيحات ذكية تكمّل أصناف سلتك الحالية:'),
        bundleTip: sanitizeText(parsed.bundleTip, 220),
        suggestions: cleanSuggestions,
      });
    } catch (err) {
      const { status, code, message } = extractErrorStatus(err);
      console.error('Gemini /api/smart-cart-assistant error:', { status, code, message });

      if (status === 400 || status === 401 || status === 403) {
        res.status(status).json({
          error: code || 'API_KEY_INVALID',
          messageAr:
            'تعذر الاتصال بـ Gemini API — يرجى التأكد من صحة مفتاح API في لوحة Settings > Secrets.',
          messageEn:
            'Could not authenticate with Gemini API. Please check your API key in Settings > Secrets.',
        });
        return;
      }

      if (status === 429) {
        res.status(429).json({
          error: 'RESOURCE_EXHAUSTED',
          messageAr:
            'تم الوصول للحد المؤقت لطلبات المساعد الذكي. حاول مرة أخرى بعد لحظات قليلة.',
          messageEn:
            'Smart assistant rate limit reached. Please try again in a moment.',
        });
        return;
      }

      res.status(502).json({
        error: code || 'GEMINI_REQUEST_FAILED',
        messageAr:
          'حدث تعذر مؤقت أثناء تحليل السلة بمساعد سند الذكي. اضغط «إعادة المحاولة».',
        messageEn:
          'Temporary error analyzing your cart. Please tap Retry.',
      });
    }
  });

  // ---------------------------------------------------------------------------
  // Paymob Egypt Unified Checkout (Visa / Mastercard / Meeza) — Server-side API
  // ---------------------------------------------------------------------------
  const PAYMOB_ORDER_ID_REGEX = /^[a-zA-Z0-9_-]{4,116}$/;
  const paymobRateBuckets = new Map<string, { count: number; resetAt: number }>();
  const PAYMOB_RATE_LIMIT_MAX = 25;
  const PAYMOB_RATE_LIMIT_WINDOW_MS = 60_000;

  interface VerifiedPaymobReceipt {
    verifiedAt: number;
    paid: boolean;
    pending: boolean;
    transactionId: string;
    orderId: string;
    amountCents: number;
    cardBrand?: string;
    cardLast4?: string;
  }
  const verifiedPaymobWebhooks = new Map<string, VerifiedPaymobReceipt>();
  const MAX_WEBHOOK_CACHE = 1000;
  const WEBHOOK_CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
  const PAYMOB_DATA_DIR = path.resolve(process.cwd(), '.data');
  const PAYMOB_WEBHOOK_FILE = path.resolve(PAYMOB_DATA_DIR, 'paymob-webhooks.json');

  function loadPersistedPaymobWebhooks() {
    if (!PAYMOB_WEBHOOK_FILE.startsWith(PAYMOB_DATA_DIR + path.sep)) return;
    try {
      if (!fs.existsSync(PAYMOB_WEBHOOK_FILE)) return;
      const raw = fs.readFileSync(PAYMOB_WEBHOOK_FILE, 'utf8');
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed)) return;
      const now = Date.now();
      for (const entry of parsed.slice(0, MAX_WEBHOOK_CACHE)) {
        if (!entry || typeof entry !== 'object') continue;
        const r = entry as Partial<VerifiedPaymobReceipt>;
        if (
          typeof r.orderId === 'string' &&
          PAYMOB_ORDER_ID_REGEX.test(r.orderId) &&
          typeof r.transactionId === 'string' &&
          typeof r.verifiedAt === 'number' &&
          now - r.verifiedAt <= WEBHOOK_CACHE_TTL_MS
        ) {
          verifiedPaymobWebhooks.set(r.orderId, {
            verifiedAt: r.verifiedAt,
            paid: Boolean(r.paid),
            pending: Boolean(r.pending),
            transactionId: sanitizeText(r.transactionId, 64),
            orderId: r.orderId,
            amountCents: Math.max(0, Math.round(Number(r.amountCents) || 0)),
            cardBrand: typeof r.cardBrand === 'string' ? sanitizeText(r.cardBrand, 32) : undefined,
            cardLast4: typeof r.cardLast4 === 'string' ? sanitizeText(r.cardLast4, 8) : undefined,
          });
        }
      }
    } catch {
      // Non-fatal: start with empty map if persisted file is absent or malformed
    }
  }

  function persistPaymobWebhooksToDisk() {
    if (!PAYMOB_WEBHOOK_FILE.startsWith(PAYMOB_DATA_DIR + path.sep)) return;
    try {
      fs.mkdirSync(PAYMOB_DATA_DIR, { recursive: true, mode: 0o700 });
      const entries = Array.from(verifiedPaymobWebhooks.values()).slice(-MAX_WEBHOOK_CACHE);
      const tmpPath = path.resolve(PAYMOB_DATA_DIR, `paymob-webhooks.tmp.${process.pid}.json`);
      if (!tmpPath.startsWith(PAYMOB_DATA_DIR + path.sep)) return;
      fs.writeFileSync(tmpPath, JSON.stringify(entries), { encoding: 'utf8', mode: 0o600 });
      fs.renameSync(tmpPath, PAYMOB_WEBHOOK_FILE);
    } catch (err) {
      console.error('Failed to persist Paymob webhook cache:', err);
    }
  }

  loadPersistedPaymobWebhooks();

  function checkPaymobRateLimit(ip: string): boolean {
    const now = Date.now();
    if (paymobRateBuckets.size > 1000) {
      for (const [k, v] of paymobRateBuckets) {
        if (v.resetAt <= now) paymobRateBuckets.delete(k);
      }
    }
    const existing = paymobRateBuckets.get(ip);
    if (!existing || existing.resetAt <= now) {
      paymobRateBuckets.set(ip, { count: 1, resetAt: now + PAYMOB_RATE_LIMIT_WINDOW_MS });
      return true;
    }
    if (existing.count >= PAYMOB_RATE_LIMIT_MAX) {
      return false;
    }
    existing.count += 1;
    return true;
  }

  function getPaymobConfig() {
    const secretKey = (process.env.PAYMOB_SECRET_KEY || '').trim();
    const publicKey = (process.env.PAYMOB_PUBLIC_KEY || '').trim();
    const rawIntegrationId = (process.env.PAYMOB_CARD_INTEGRATION_ID || '').trim();
    const integrationId = Number(rawIntegrationId);
    const rawWalletIntegrationId = (process.env.PAYMOB_WALLET_INTEGRATION_ID || '').trim();
    const walletIntegrationId = Number(rawWalletIntegrationId);
    const hasWalletIntegration =
      Boolean(rawWalletIntegrationId) &&
      Number.isInteger(walletIntegrationId) &&
      walletIntegrationId > 0;
    const hmacSecret = (process.env.PAYMOB_HMAC_SECRET || '').trim();

    const missingKeys: string[] = [];
    if (!secretKey) missingKeys.push('PAYMOB_SECRET_KEY');
    if (!publicKey) missingKeys.push('PAYMOB_PUBLIC_KEY');
    if (!rawIntegrationId || !Number.isInteger(integrationId) || integrationId <= 0) {
      missingKeys.push('PAYMOB_CARD_INTEGRATION_ID');
    }
    if (!hmacSecret) missingKeys.push('PAYMOB_HMAC_SECRET');

    const configured = missingKeys.length === 0;
    const mode: 'live' | 'test' | 'unconfigured' = !configured
      ? 'unconfigured'
      : secretKey.includes('_test_') || publicKey.includes('_test_')
        ? 'test'
        : 'live';

    const paymentMethodIds = hasWalletIntegration
      ? [integrationId, walletIntegrationId]
      : [integrationId];

    return {
      configured,
      mode,
      missingKeysCount: missingKeys.length,
      secretKey,
      publicKey,
      integrationId,
      walletIntegrationId: hasWalletIntegration ? walletIntegrationId : null,
      walletEnabled: hasWalletIntegration,
      paymentMethodIds,
      hmacSecret,
    };
  }

  function toPaymobHmacString(value: unknown): string {
    if (value === null || value === undefined) return '';
    if (typeof value === 'boolean') return value ? 'true' : 'false';
    return String(value);
  }

  function buildPaymobCanonicalString(fields: Record<string, unknown>): string {
    // Paymob Egypt official 20-field alphabetical HMAC-SHA512 concatenation order
    const orderedKeys = [
      'amount_cents',
      'created_at',
      'currency',
      'error_occured',
      'has_parent_transaction',
      'id',
      'integration_id',
      'is_3d_secure',
      'is_auth',
      'is_capture',
      'is_refunded',
      'is_standalone_payment',
      'is_voided',
      'order',
      'owner',
      'pending',
      'source_data.pan',
      'source_data.sub_type',
      'source_data.type',
      'success',
    ];
    return orderedKeys.map((key) => toPaymobHmacString(fields[key])).join('');
  }

  function verifyPaymobHmac512(
    fields: Record<string, unknown>,
    providedHmac: string,
    hmacSecret: string
  ): boolean {
    if (!providedHmac || !hmacSecret) return false;
    const cleanProvided = providedHmac.trim().toLowerCase();
    if (!/^[0-9a-f]{128}$/.test(cleanProvided)) return false;

    const canonical = buildPaymobCanonicalString(fields);
    const expectedHex = crypto
      .createHmac('sha512', hmacSecret)
      .update(canonical, 'utf8')
      .digest('hex')
      .toLowerCase();

    const a = Buffer.from(expectedHex, 'hex');
    const b = Buffer.from(cleanProvided, 'hex');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  function isSafeHttpUrl(urlStr: string): boolean {
    try {
      const parsed = new URL(urlStr);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      return false;
    }
  }

  function splitCustomerName(fullName: string): { firstName: string; lastName: string } {
    const parts = sanitizeText(fullName, 120)
      .split(/\s+/)
      .filter(Boolean);
    if (parts.length === 0) return { firstName: 'Sanad', lastName: 'Customer' };
    if (parts.length === 1) return { firstName: parts[0], lastName: 'Customer' };
    return {
      firstName: parts[0].slice(0, 50),
      lastName: parts.slice(1).join(' ').slice(0, 50),
    };
  }

  function normalizeEgyptPhone(rawPhone: string): string {
    const digits = rawPhone.replace(/[^\d+]/g, '').trim();
    if (digits.startsWith('+20') && digits.length >= 12) return digits.slice(0, 15);
    if (digits.startsWith('20') && digits.length >= 11) return `+${digits.slice(0, 14)}`;
    if (digits.startsWith('0') && digits.length >= 10) return `+2${digits.slice(0, 12)}`;
    return digits.length >= 8 ? `+20${digits.slice(0, 11)}` : '+201000000000';
  }

  function cacheVerifiedWebhook(receipt: VerifiedPaymobReceipt) {
    const now = Date.now();
    if (verifiedPaymobWebhooks.size >= MAX_WEBHOOK_CACHE) {
      for (const [k, v] of verifiedPaymobWebhooks) {
        if (now - v.verifiedAt > WEBHOOK_CACHE_TTL_MS) verifiedPaymobWebhooks.delete(k);
      }
      if (verifiedPaymobWebhooks.size >= MAX_WEBHOOK_CACHE) {
        const oldestKey = verifiedPaymobWebhooks.keys().next().value;
        if (oldestKey) verifiedPaymobWebhooks.delete(oldestKey);
      }
    }
    verifiedPaymobWebhooks.set(receipt.orderId, receipt);
    persistPaymobWebhooksToDisk();
  }

  app.get('/api/payments/paymob/status', (_req, res) => {
    const cfg = getPaymobConfig();
    res.json({
      configured: cfg.configured,
      mode: cfg.mode,
      walletEnabled: cfg.walletEnabled,
      missingKeysCount: cfg.missingKeysCount,
    });
  });

  app.post('/api/payments/paymob/create-intention', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkPaymobRateLimit(clientIp)) {
      res.status(429).json({
        error: 'RATE_LIMITED',
        messageAr: 'تم إرسال عدة محاولات دفع متتالية — يرجى الانتظار دقيقة ثم المحاولة مرة أخرى.',
      });
      return;
    }

    const authCheck = await verifyFirebaseIdToken(req.headers.authorization, false);
    if ('error' in authCheck) {
      res.status(401).json({
        error: authCheck.error,
        messageAr: authCheck.messageAr,
      });
      return;
    }

    const cfg = getPaymobConfig();
    if (!cfg.configured) {
      res.status(503).json({
        error: 'PAYMOB_NOT_CONFIGURED',
        messageAr:
          'تم حفظ طلبك بنجاح، لكن بوابة الدفع الإلكتروني Paymob غير مفعّلة بعد. أضف مفاتيح Paymob الأربعة في Settings > Secrets لتفعيل الدفع بالبطاقة مباشرة.',
        messageEn:
          'Your order was saved, but Paymob keys are not configured yet in Settings > Secrets.',
      });
      return;
    }

    const body = req.body as Record<string, unknown> | null;
    const orderId = sanitizeText(body?.orderId, 116);
    const orderNumber = sanitizeText(body?.orderNumber, 48);
    const amountEgp = sanitizePositiveNumber(body?.amountEgp, 0);
    const customerName = sanitizeText(body?.customerName, 120);
    const email = sanitizeText(body?.email, 160);
    const phone = sanitizeText(body?.phone, 25);
    const address = sanitizeText(body?.address, 400);
    const returnUrl = sanitizeText(body?.returnUrl, 500);

    if (!PAYMOB_ORDER_ID_REGEX.test(orderId) || !orderNumber) {
      res.status(400).json({
        error: 'INVALID_ORDER_ID',
        messageAr: 'بيانات رقم الطلب غير صالحة لبدء الدفع الإلكتروني.',
      });
      return;
    }

    if (amountEgp < 1 || amountEgp > 6_000_000) {
      res.status(400).json({
        error: 'INVALID_AMOUNT',
        messageAr: 'قيمة الطلب غير صالحة للدفع عبر البطاقة.',
      });
      return;
    }

    if (!returnUrl || !isSafeHttpUrl(returnUrl) || !isAllowedReturnUrl(returnUrl, req)) {
      res.status(400).json({
        error: 'INVALID_RETURN_URL',
        messageAr: 'رابط العودة بعد الدفع غير صالح أو لا ينتمي لنطاق التطبيق.',
      });
      return;
    }

    const amountCents = Math.round(amountEgp * 100);
    const { firstName, lastName } = splitCustomerName(customerName);
    const safeEmail = email.includes('@') ? email : 'customer@sanad.store';
    const safePhone = normalizeEgyptPhone(phone);
    const safeStreet = address || 'Cairo, Egypt';

    const appUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
    const reqHost = (req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim();
    const inferredOrigin =
      reqHost && !reqHost.startsWith('localhost') && !reqHost.startsWith('127.0.0.1')
        ? `https://${reqHost}`
        : '';
    const webhookBase =
      appUrl && appUrl !== 'MY_APP_URL' && isSafeHttpUrl(appUrl) ? appUrl : inferredOrigin;
    const notificationUrl = webhookBase
      ? `${webhookBase}/api/payments/paymob/webhook`
      : undefined;

    const intentionPayload: Record<string, unknown> = {
      amount: amountCents,
      currency: 'EGP',
      payment_methods: cfg.paymentMethodIds,
      items: [
        {
          name: `Sanad Order ${orderNumber}`.slice(0, 50),
          amount: amountCents,
          description: `Sanad Store Order ${orderNumber}`.slice(0, 120),
          quantity: 1,
        },
      ],
      billing_data: {
        apartment: 'NA',
        first_name: firstName,
        last_name: lastName,
        street: safeStreet.slice(0, 120),
        building: 'NA',
        phone_number: safePhone,
        country: 'EG',
        email: safeEmail,
        floor: 'NA',
        state: 'Cairo',
        city: 'Cairo',
      },
      extras: {
        sanad_order_id: orderId,
        sanad_order_number: orderNumber,
      },
      special_reference: orderId,
      redirection_url: returnUrl,
    };

    if (notificationUrl) {
      intentionPayload.notification_url = notificationUrl;
    }

    try {
      const paymobRes = await fetch('https://accept.paymob.com/v1/intention/', {
        method: 'POST',
        headers: {
          Authorization: `Token ${cfg.secretKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(intentionPayload),
      });

      const rawText = await paymobRes.text();
      let paymobJson: Record<string, unknown> | null = null;
      try {
        paymobJson = JSON.parse(rawText) as Record<string, unknown>;
      } catch {
        paymobJson = null;
      }

      if (!paymobRes.ok || !paymobJson || typeof paymobJson.client_secret !== 'string') {
        console.error('Paymob intention creation failed:', {
          status: paymobRes.status,
          detail: paymobJson?.detail || paymobJson?.message || rawText.slice(0, 240),
        });
        res.status(502).json({
          error: 'PAYMOB_INTENTION_FAILED',
          messageAr:
            'تعذر تهيئة صفحة الدفع الآمن من Paymob حالياً. تأكد من صحة مفاتيح Paymob وIntegration ID أو حاول مرة أخرى.',
        });
        return;
      }

      const clientSecret = paymobJson.client_secret;
      const intentionId = typeof paymobJson.id === 'string' ? paymobJson.id : '';
      const checkoutUrl = `https://accept.paymob.com/unifiedcheckout/?publicKey=${encodeURIComponent(
        cfg.publicKey
      )}&clientSecret=${encodeURIComponent(clientSecret)}`;

      res.json({
        checkoutUrl,
        intentionId,
        mode: cfg.mode,
      });
    } catch (err) {
      console.error('Paymob network error:', err);
      res.status(502).json({
        error: 'PAYMOB_NETWORK_ERROR',
        messageAr: 'تعذر الاتصال بخادم Paymob حالياً. يرجى المحاولة مرة أخرى بعد لحظات.',
      });
    }
  });

  app.post('/api/payments/paymob/webhook', (req, res) => {
    const cfg = getPaymobConfig();
    if (!cfg.configured) {
      res.status(503).json({ ok: false, error: 'PAYMOB_NOT_CONFIGURED' });
      return;
    }

    const body = req.body as { obj?: Record<string, unknown>; hmac?: string } | null;
    const obj = body?.obj;
    const providedHmac =
      typeof req.query.hmac === 'string'
        ? req.query.hmac
        : typeof body?.hmac === 'string'
          ? body.hmac
          : '';

    if (!obj || typeof obj !== 'object' || !providedHmac) {
      res.status(400).json({ ok: false, error: 'INVALID_PAYLOAD' });
      return;
    }

    const orderObj = (obj.order as Record<string, unknown> | undefined) || {};
    const sourceData = (obj.source_data as Record<string, unknown> | undefined) || {};

    const hmacFields: Record<string, unknown> = {
      amount_cents: obj.amount_cents,
      created_at: obj.created_at,
      currency: obj.currency,
      error_occured: obj.error_occured,
      has_parent_transaction: obj.has_parent_transaction,
      id: obj.id,
      integration_id: obj.integration_id,
      is_3d_secure: obj.is_3d_secure,
      is_auth: obj.is_auth,
      is_capture: obj.is_capture,
      is_refunded: obj.is_refunded,
      is_standalone_payment: obj.is_standalone_payment,
      is_voided: obj.is_voided,
      order: orderObj.id ?? obj.order,
      owner: obj.owner,
      pending: obj.pending,
      'source_data.pan': sourceData.pan,
      'source_data.sub_type': sourceData.sub_type,
      'source_data.type': sourceData.type,
      success: obj.success,
    };

    if (!verifyPaymobHmac512(hmacFields, providedHmac, cfg.hmacSecret)) {
      res.status(401).json({ ok: false, error: 'INVALID_HMAC' });
      return;
    }

    const merchantOrderId = sanitizeText(orderObj.merchant_order_id, 116);
    const transactionId = sanitizeText(String(obj.id ?? ''), 64);
    const isSuccess = obj.success === true || obj.success === 'true';
    const isPending = obj.pending === true || obj.pending === 'true';
    const isError = obj.error_occured === true || obj.error_occured === 'true';
    const panRaw = sanitizeText(String(sourceData.pan ?? ''), 32);
    const cardLast4 = panRaw ? panRaw.slice(-4) : undefined;
    const cardBrand = sanitizeText(String(sourceData.sub_type ?? sourceData.type ?? ''), 32) || undefined;

    if (merchantOrderId && PAYMOB_ORDER_ID_REGEX.test(merchantOrderId)) {
      cacheVerifiedWebhook({
        verifiedAt: Date.now(),
        paid: isSuccess && !isPending && !isError,
        pending: isPending,
        transactionId,
        orderId: merchantOrderId,
        amountCents: Number(obj.amount_cents) || 0,
        cardBrand,
        cardLast4,
      });
    }

    res.status(200).json({ ok: true });
  });

  app.post('/api/payments/paymob/verify-callback', (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkPaymobRateLimit(clientIp)) {
      res.status(429).json({ verified: false, error: 'RATE_LIMITED' });
      return;
    }

    const cfg = getPaymobConfig();
    if (!cfg.configured) {
      res.status(503).json({ verified: false, error: 'PAYMOB_NOT_CONFIGURED' });
      return;
    }

    const body = req.body as {
      params?: Record<string, string>;
      expectedAmountEgp?: number;
    } | null;
    const params = body?.params;
    if (!params || typeof params !== 'object') {
      res.status(400).json({ verified: false, error: 'INVALID_PARAMS' });
      return;
    }

    const providedHmac = typeof params.hmac === 'string' ? params.hmac : '';
    const hmacFields: Record<string, unknown> = {
      amount_cents: params.amount_cents ?? '',
      created_at: params.created_at ?? '',
      currency: params.currency ?? '',
      error_occured: params.error_occured ?? '',
      has_parent_transaction: params.has_parent_transaction ?? '',
      id: params.id ?? '',
      integration_id: params.integration_id ?? '',
      is_3d_secure: params.is_3d_secure ?? '',
      is_auth: params.is_auth ?? '',
      is_capture: params.is_capture ?? '',
      is_refunded: params.is_refunded ?? '',
      is_standalone_payment: params.is_standalone_payment ?? '',
      is_voided: params.is_voided ?? '',
      order: params.order ?? '',
      owner: params.owner ?? '',
      pending: params.pending ?? '',
      'source_data.pan': params['source_data.pan'] ?? '',
      'source_data.sub_type': params['source_data.sub_type'] ?? '',
      'source_data.type': params['source_data.type'] ?? '',
      success: params.success ?? '',
    };

    if (!verifyPaymobHmac512(hmacFields, providedHmac, cfg.hmacSecret)) {
      res.status(400).json({
        verified: false,
        error: 'INVALID_HMAC',
        messageAr: 'تعذر التحقق من توقيع عملية الدفع من Paymob.',
      });
      return;
    }

    const isSuccess = String(params.success).toLowerCase() === 'true';
    const isPending = String(params.pending).toLowerCase() === 'true';
    const isError = String(params.error_occured).toLowerCase() === 'true';
    const orderId = sanitizeText(
      params.merchant_order_id || params.sanad_service_payment_id || params.sanad_order_id || '',
      116
    );
    const servicePaymentId = sanitizeText(params.sanad_service_payment_id || '', 116);
    const transactionId = sanitizeText(params.id || '', 64);
    const amountCents = Number(params.amount_cents) || 0;
    const paidAmountEgp = Math.round(amountCents) / 100;
    const expectedAmountEgp = sanitizePositiveNumber(body?.expectedAmountEgp, 0);
    const amountMismatch =
      expectedAmountEgp > 0 && paidAmountEgp + 0.5 < expectedAmountEgp;
    const panRaw = sanitizeText(params['source_data.pan'] || '', 32);
    const cardLast4 = panRaw ? panRaw.slice(-4) : undefined;
    const cardBrand =
      sanitizeText(params['source_data.sub_type'] || params['source_data.type'] || '', 32) ||
      undefined;
    const cachedWebhook = orderId ? verifiedPaymobWebhooks.get(orderId) : undefined;

    res.json({
      verified: true,
      paid: isSuccess && !isPending && !isError && !amountMismatch,
      pending: isPending,
      amountMismatch,
      webhookConfirmed: Boolean(cachedWebhook?.paid),
      transactionId,
      orderId,
      servicePaymentId,
      amountEgp: paidAmountEgp,
      cardBrand,
      cardLast4,
    });
  });

  const firebaseAppletCfg = (() => {
    try {
      const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
      if (fs.existsSync(cfgPath)) {
        const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as {
          projectId?: unknown;
          firestoreDatabaseId?: unknown;
        };
        return {
          projectId: typeof parsed.projectId === 'string' ? parsed.projectId.trim() : '',
          databaseId:
            typeof parsed.firestoreDatabaseId === 'string' && parsed.firestoreDatabaseId.trim()
              ? parsed.firestoreDatabaseId.trim()
              : '(default)',
        };
      }
    } catch {
      // Fallback to env below
    }
    return {
      projectId: (process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || '').trim(),
      databaseId: '(default)',
    };
  })();

  const SITE_OWNER_EMAILS = new Set([
    'hossamelkomy146@gmail.com',
    'hossamelkomy84@gmail.com',
  ]);

  function isAllowedReturnUrl(rawUrl: string, req: express.Request): boolean {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
      const allowedOrigins = new Set<string>();
      const appUrlEnv = (process.env.APP_URL || '').trim();
      if (appUrlEnv && appUrlEnv !== 'MY_APP_URL') {
        try {
          allowedOrigins.add(new URL(appUrlEnv).origin);
        } catch {
          // ignore malformed env
        }
      }
      const host = (req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim();
      if (host) {
        allowedOrigins.add(`https://${host}`);
        allowedOrigins.add(`http://${host}`);
      }
      const reqOrigin = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
      if (reqOrigin) {
        try {
          const parsedOrigin = new URL(reqOrigin);
          if (!host || parsedOrigin.host === host) {
            allowedOrigins.add(parsedOrigin.origin);
          }
        } catch {
          // ignore
        }
      }
      return allowedOrigins.has(parsed.origin);
    } catch {
      return false;
    }
  }

  let cachedGoogleCerts: { certs: Record<string, string>; expiresAt: number } | null = null;

  async function fetchGoogleSecureTokenCerts(forceRefresh = false): Promise<Record<string, string>> {
    const now = Date.now();
    if (!forceRefresh && cachedGoogleCerts && now < cachedGoogleCerts.expiresAt) {
      return cachedGoogleCerts.certs;
    }
    const resp = await fetch(
      'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
      { headers: { Accept: 'application/json' } }
    );
    if (!resp.ok) {
      throw new Error(`CERT_FETCH_${resp.status}`);
    }
    const certs = (await resp.json()) as Record<string, string>;
    const cc = resp.headers.get('cache-control') || '';
    const maxAgeMatch = /max-age=(\d+)/i.exec(cc);
    const maxAgeSec = maxAgeMatch ? Math.max(60, Math.min(86400, Number(maxAgeMatch[1]))) : 3600;
    cachedGoogleCerts = { certs, expiresAt: now + maxAgeSec * 1000 };
    return certs;
  }

  async function verifyFirebaseIdToken(
    authHeader: string | undefined,
    requireEmailVerified = true
  ): Promise<
    | { ok: true; uid: string; email: string; token: string }
    | { ok: false; error: string; messageAr: string }
  > {
    const projectId = firebaseAppletCfg.projectId;
    if (!projectId) {
      return {
        ok: false,
        error: 'AUTH_CONFIG_MISSING',
        messageAr: 'إعدادات التحقق من الهوية غير مكتملة على الخادم.',
      };
    }
    const rawHeader = typeof authHeader === 'string' ? authHeader.trim() : '';
    if (!rawHeader.startsWith('Bearer ')) {
      return {
        ok: false,
        error: 'AUTH_REQUIRED',
        messageAr: 'يلزم تسجيل الدخول بحساب موثّق لإتمام هذه العملية.',
      };
    }
    const token = rawHeader.slice(7).trim();
    const parts = token.split('.');
    if (parts.length !== 3 || parts.some((p) => !p)) {
      return {
        ok: false,
        error: 'INVALID_TOKEN_FORMAT',
        messageAr: 'رمز التحقق من الهوية غير صالح.',
      };
    }

    try {
      const [headerB64, payloadB64, sigB64] = parts;
      const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as {
        alg?: unknown;
        kid?: unknown;
      };
      const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
        aud?: unknown;
        iss?: unknown;
        sub?: unknown;
        exp?: unknown;
        iat?: unknown;
        auth_time?: unknown;
        email?: unknown;
        email_verified?: unknown;
        phone_number?: unknown;
      };

      if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
        return { ok: false, error: 'INVALID_TOKEN_HEADER', messageAr: 'توقيع الجلسة غير مدعوم.' };
      }

      const nowSec = Math.floor(Date.now() / 1000);
      const expectedIss = `https://securetoken.google.com/${projectId}`;
      if (
        payload.aud !== projectId ||
        payload.iss !== expectedIss ||
        typeof payload.sub !== 'string' ||
        payload.sub.length === 0 ||
        payload.sub.length > 128 ||
        typeof payload.exp !== 'number' ||
        payload.exp <= nowSec ||
        typeof payload.iat !== 'number' ||
        payload.iat > nowSec + 300 ||
        (typeof payload.auth_time === 'number' && payload.auth_time > nowSec + 300)
      ) {
        return {
          ok: false,
          error: 'TOKEN_CLAIMS_INVALID',
          messageAr: 'انتهت صلاحية الجلسة أو بيانات الحساب غير صالحة — يرجى إعادة تسجيل الدخول.',
        };
      }

      const hasVerifiedEmail = payload.email_verified === true;
      const hasVerifiedPhone = typeof payload.phone_number === 'string' && payload.phone_number.length >= 8;
      if (requireEmailVerified ? !hasVerifiedEmail : !hasVerifiedEmail && !hasVerifiedPhone) {
        return {
          ok: false,
          error: 'ACCOUNT_NOT_VERIFIED',
          messageAr: 'يلزم تأكيد البريد الإلكتروني أو رقم الهاتف للحساب قبل المتابعة.',
        };
      }

      let certs = await fetchGoogleSecureTokenCerts(false);
      let cert = certs[header.kid];
      if (!cert) {
        certs = await fetchGoogleSecureTokenCerts(true);
        cert = certs[header.kid];
      }
      if (!cert) {
        return { ok: false, error: 'UNKNOWN_SIGNING_KEY', messageAr: 'تعذر مطابقة مفتاح التوثيق.' };
      }

      const verifier = crypto.createVerify('RSA-SHA256');
      verifier.update(`${headerB64}.${payloadB64}`);
      verifier.end();
      const signatureValid = verifier.verify(cert, Buffer.from(sigB64, 'base64url'));
      if (!signatureValid) {
        return { ok: false, error: 'INVALID_SIGNATURE', messageAr: 'توقيع الجلسة غير صحيح.' };
      }

      return {
        ok: true,
        uid: payload.sub,
        email: typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '',
        token,
      };
    } catch {
      return {
        ok: false,
        error: 'TOKEN_VERIFICATION_FAILED',
        messageAr: 'تعذر التحقق من الجلسة حالياً — يرجى المحاولة مرة أخرى.',
      };
    }
  }

  async function verifyStaffOrOwner(authUser: {
    email: string;
    token: string;
  }): Promise<{ ok: true; role: 'owner' | 'supervisor' } | { ok: false; error: string; messageAr: string }> {
    const cleanEmail = authUser.email.trim().toLowerCase();
    if (!cleanEmail) {
      return {
        ok: false,
        error: 'STAFF_ONLY',
        messageAr: 'هذا الإجراء متاح للمالك والمشرفين المعتمدين فقط.',
      };
    }
    if (SITE_OWNER_EMAILS.has(cleanEmail)) {
      return { ok: true, role: 'owner' };
    }
    const emailDocId = cleanEmail.replace(/[^a-z0-9]/g, '_');
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      firebaseAppletCfg.projectId
    )}/databases/${encodeURIComponent(
      firebaseAppletCfg.databaseId
    )}/documents/supervisors/${encodeURIComponent(emailDocId)}`;
    try {
      const resp = await fetch(url, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${authUser.token}`,
          Accept: 'application/json',
        },
      });
      if (!resp.ok) {
        return {
          ok: false,
          error: 'STAFF_ONLY',
          messageAr: 'هذا الإجراء متاح للمالك والمشرفين المعتمدين فقط.',
        };
      }
      const docJson = (await resp.json()) as {
        fields?: { active?: { booleanValue?: boolean } };
      };
      if (docJson.fields?.active?.booleanValue === false) {
        return {
          ok: false,
          error: 'STAFF_SUSPENDED',
          messageAr: 'حساب المشرف غير نشط حالياً.',
        };
      }
      return { ok: true, role: 'supervisor' };
    } catch {
      return {
        ok: false,
        error: 'STAFF_CHECK_FAILED',
        messageAr: 'تعذر التحقق من صلاحية المشرف حالياً. يرجى المحاولة مرة أخرى.',
      };
    }
  }

  app.post('/api/payments/paymob/inquiry', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkPaymobRateLimit(clientIp)) {
      res.status(429).json({
        ok: false,
        error: 'RATE_LIMITED',
        messageAr: 'تم تجاوز حد محاولات التحقق — حاول بعد دقيقة.',
      });
      return;
    }

    const authCheck = await verifyFirebaseIdToken(req.headers.authorization, true);
    if ('error' in authCheck) {
      res.status(401).json({
        ok: false,
        error: authCheck.error,
        messageAr: authCheck.messageAr,
      });
      return;
    }

    const staffCheck = await verifyStaffOrOwner(authCheck);
    if ('error' in staffCheck) {
      res.status(403).json({
        ok: false,
        error: staffCheck.error,
        messageAr: staffCheck.messageAr,
      });
      return;
    }

    const body = req.body as { orderId?: unknown; transactionId?: unknown } | null;
    const orderId = sanitizeText(body?.orderId, 116);
    const transactionId = sanitizeText(body?.transactionId, 32);

    const cached = orderId ? verifiedPaymobWebhooks.get(orderId) : undefined;
    if (cached) {
      res.json({
        ok: true,
        source: 'webhook_cache',
        paid: cached.paid,
        pending: cached.pending,
        transactionId: cached.transactionId,
        amountEgp: Math.round(cached.amountCents) / 100,
        cardBrand: cached.cardBrand,
        cardLast4: cached.cardLast4,
        messageAr: cached.paid
          ? `تم تأكيد العملية #${cached.transactionId} من Webhook Paymob بمبلغ ${Math.round(cached.amountCents) / 100} ج.م.`
          : 'العملية مسجلة في Paymob لكنها لم تكتمل بنجاح.',
      });
      return;
    }

    const cfg = getPaymobConfig();
    if (!cfg.configured) {
      res.status(503).json({
        ok: false,
        error: 'PAYMOB_NOT_CONFIGURED',
        messageAr: 'بوابة Paymob غير مفعّلة بعد — أضف المفاتيح الأربعة لتفعيل التحقق المباشر.',
      });
      return;
    }

    if (!/^[0-9]{5,24}$/.test(transactionId)) {
      res.status(400).json({
        ok: false,
        error: 'INVALID_TRANSACTION_ID',
        messageAr: 'رقم معاملة Paymob غير صالح أو لم تكتمل عملية الدفع بعد.',
      });
      return;
    }

    try {
      const txRes = await fetch(
        `https://accept.paymob.com/api/acceptance/transactions/${encodeURIComponent(transactionId)}`,
        {
          method: 'GET',
          headers: {
            Authorization: `Token ${cfg.secretKey}`,
            Accept: 'application/json',
          },
        }
      );

      if (!txRes.ok) {
        res.status(502).json({
          ok: false,
          error: 'PAYMOB_INQUIRY_FAILED',
          messageAr: 'تعذر جلب حالة العملية من خادم Paymob حالياً. تحقق من لوحة Paymob مباشرة.',
        });
        return;
      }

      const txJson = (await txRes.json()) as Record<string, unknown>;
      const isSuccess = txJson.success === true || txJson.success === 'true';
      const isPending = txJson.pending === true || txJson.pending === 'true';
      const isError = txJson.error_occured === true || txJson.error_occured === 'true';
      const amountEgp = Math.round(Number(txJson.amount_cents) || 0) / 100;
      const paid = isSuccess && !isPending && !isError;

      res.json({
        ok: true,
        source: 'paymob_api',
        paid,
        pending: isPending,
        transactionId,
        amountEgp,
        messageAr: paid
          ? `عملية مؤكدة من خادم Paymob (#${transactionId}) بقيمة ${amountEgp} ج.م ✓`
          : 'العملية غير مؤكدة أو فاشلة على خادم Paymob.',
      });
    } catch {
      res.status(502).json({
        ok: false,
        error: 'PAYMOB_INQUIRY_NETWORK_ERROR',
        messageAr: 'تعذر الاتصال بخادم Paymob للاستعلام عن العملية حالياً.',
      });
    }
  });

  app.post('/api/payments/paymob/check-order', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkPaymobRateLimit(clientIp)) {
      res.status(429).json({ ok: false, found: false, error: 'RATE_LIMITED' });
      return;
    }

    const authCheck = await verifyFirebaseIdToken(req.headers.authorization, false);
    if ('error' in authCheck) {
      res.status(401).json({
        ok: false,
        found: false,
        error: authCheck.error,
        messageAr: authCheck.messageAr,
      });
      return;
    }

    const body = req.body as {
      orderId?: unknown;
      collection?: unknown;
      expectedAmountEgp?: unknown;
    } | null;
    const orderId = sanitizeText(body?.orderId, 116);
    const targetCollection =
      body?.collection === 'servicePayments' ? 'servicePayments' : 'orders';

    if (!PAYMOB_ORDER_ID_REGEX.test(orderId)) {
      res.status(400).json({ ok: false, found: false, error: 'INVALID_ORDER_ID' });
      return;
    }

    // Verify the authenticated caller has Firestore read permission on this exact document
    const docUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      firebaseAppletCfg.projectId
    )}/databases/${encodeURIComponent(
      firebaseAppletCfg.databaseId
    )}/documents/${targetCollection}/${encodeURIComponent(orderId)}`;

    let authoritativeAmountEgp = sanitizePositiveNumber(body?.expectedAmountEgp, 0);
    try {
      const docResp = await fetch(docUrl, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${authCheck.token}`,
          Accept: 'application/json',
        },
      });
      if (!docResp.ok) {
        res.status(403).json({
          ok: false,
          found: false,
          error: 'FORBIDDEN_ORDER_ACCESS',
          messageAr: 'غير مصرح بالاستعلام عن حالة سداد هذا الطلب.',
        });
        return;
      }
      const docJson = (await docResp.json()) as {
        fields?: Record<string, { doubleValue?: number; integerValue?: string }>;
      };
      const amountField =
        targetCollection === 'servicePayments'
          ? docJson.fields?.amountEgp
          : docJson.fields?.finalTotal;
      const fsAmount =
        typeof amountField?.doubleValue === 'number'
          ? amountField.doubleValue
          : typeof amountField?.integerValue === 'string'
            ? Number(amountField.integerValue)
            : 0;
      if (Number.isFinite(fsAmount) && fsAmount > 0) {
        authoritativeAmountEgp = fsAmount;
      }
    } catch {
      res.status(502).json({ ok: false, found: false, error: 'ORDER_VERIFY_FAILED' });
      return;
    }

    const receipt = verifiedPaymobWebhooks.get(orderId);
    if (!receipt) {
      res.json({ ok: true, found: false });
      return;
    }

    const paidAmountEgp = Math.round(receipt.amountCents) / 100;
    const amountMismatch =
      authoritativeAmountEgp > 0 && paidAmountEgp + 0.5 < authoritativeAmountEgp;

    res.json({
      ok: true,
      found: true,
      paid: receipt.paid && !amountMismatch,
      pending: receipt.pending,
      amountMismatch,
      transactionId: receipt.transactionId,
      amountEgp: paidAmountEgp,
      cardBrand: receipt.cardBrand,
      cardLast4: receipt.cardLast4,
    });
  });

  // Serve packed /assets/**/*.webp catalog images from single indexed binary pack (works in both dev & prod)
  const assetPackPath = path.resolve(process.cwd(), 'public', 'assets-bundle.pack');
  if (fs.existsSync(assetPackPath)) {
    try {
      const packFd = fs.openSync(assetPackPath, 'r');
      const headerBuf = Buffer.alloc(8);
      fs.readSync(packFd, headerBuf, 0, 8, 0);
      if (headerBuf.toString('ascii', 0, 4) === 'SNDP') {
        const indexLen = headerBuf.readUInt32BE(4);
        const indexBuf = Buffer.alloc(indexLen);
        fs.readSync(packFd, indexBuf, 0, indexLen, 8);
        const packIndex = JSON.parse(indexBuf.toString('utf8')) as Record<string, [number, number]>;
        const dataOffset = 8 + indexLen;

        app.use((req, res, next) => {
          if (req.method !== 'GET' && req.method !== 'HEAD') {
            next();
            return;
          }
          let reqPath = req.path;
          if (!reqPath.startsWith('/assets/') || !reqPath.endsWith('.webp')) {
            next();
            return;
          }
          let entry = packIndex[reqPath];
          if (!entry && reqPath.includes('%')) {
            try {
              reqPath = decodeURIComponent(reqPath);
              entry = packIndex[reqPath];
            } catch {
              // ignore malformed URI encoding
            }
          }
          if (!entry) {
            next();
            return;
          }
          const [offset, length] = entry;
          const etag = `"sndp-${offset}-${length}"`;
          res.setHeader('Content-Type', 'image/webp');
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          res.setHeader('ETag', etag);
          if (req.headers['if-none-match'] === etag) {
            res.status(304).end();
            return;
          }
          res.setHeader('Content-Length', String(length));
          if (req.method === 'HEAD') {
            res.status(200).end();
            return;
          }
          const outBuf = Buffer.allocUnsafe(length);
          fs.read(packFd, outBuf, 0, length, dataOffset + offset, (err, bytesRead) => {
            if (err || bytesRead !== length) {
              res.status(500).end();
              return;
            }
            res.status(200).end(outBuf);
          });
        });
      } else {
        fs.closeSync(packFd);
      }
    } catch (err) {
      console.warn('[assets-pack] Failed to initialize asset pack:', err);
    }
  }

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const publicDir = path.resolve(process.cwd(), 'public');
    const srcAssetsDir = path.resolve(process.cwd(), 'src/assets');
    const staticOptions = {
      index: false,
      etag: true,
      lastModified: true,
      setHeaders: (res: express.Response, filePath: string) => {
        const normalized = filePath.replace(/\\/g, '/');
        if (normalized.includes('/assets/')) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        } else if (
          normalized.endsWith('/sw.js') ||
          normalized.endsWith('/sw-notifications.js') ||
          normalized.endsWith('/manifest.webmanifest') ||
          normalized.endsWith('/index.html')
        ) {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        } else {
          res.setHeader('Cache-Control', 'public, max-age=86400');
        }
      },
    };
    app.use(express.static(distDir, staticOptions));
    app.use(express.static(publicDir, staticOptions));
    app.use('/src/assets', express.static(srcAssetsDir, staticOptions));
    app.use((req, res, next) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'NOT_FOUND' });
        return;
      }
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.sendFile(indexHtml);
      } else {
        next();
      }
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`Sanad server listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Sanad server:', err);
  process.exit(1);
});
