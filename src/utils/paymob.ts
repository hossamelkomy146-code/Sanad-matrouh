import { auth } from '../lib/firebase';

export interface PaymobStatusResponse {
  configured: boolean;
  mode: 'live' | 'test' | 'unconfigured';
  missingKeysCount: number;
}

export interface CreatePaymobIntentionInput {
  orderId: string;
  orderNumber: string;
  amountEgp: number;
  customerName: string;
  email: string;
  phone: string;
  address: string;
  returnUrl?: string;
}

export interface CreatePaymobIntentionResult {
  ok: boolean;
  checkoutUrl?: string;
  intentionId?: string;
  mode?: 'live' | 'test';
  errorCode?: string;
  messageAr?: string;
}

export interface PaymobCallbackVerifyResult {
  verified: boolean;
  paid?: boolean;
  pending?: boolean;
  amountMismatch?: boolean;
  webhookConfirmed?: boolean;
  transactionId?: string;
  orderId?: string;
  servicePaymentId?: string;
  amountEgp?: number;
  cardBrand?: string;
  cardLast4?: string;
  error?: string;
  messageAr?: string;
}

export interface PaymobInquiryResult {
  ok: boolean;
  source?: 'webhook_cache' | 'paymob_api';
  paid?: boolean;
  pending?: boolean;
  transactionId?: string;
  amountEgp?: number;
  cardBrand?: string;
  cardLast4?: string;
  error?: string;
  messageAr?: string;
}

export function buildPaymobReturnUrl(orderId: string): string {
  const origin =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : '';
  return `${origin}/?paymob_return=1&sanad_order_id=${encodeURIComponent(orderId)}`;
}

export function buildServicePaymobReturnUrl(
  servicePaymentId: string,
  serviceHash = ''
): string {
  const origin =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : '';
  const hashPart = serviceHash ? (serviceHash.startsWith('#') ? serviceHash : `#${serviceHash}`) : '';
  return `${origin}/?paymob_return=1&sanad_service_payment_id=${encodeURIComponent(
    servicePaymentId
  )}${hashPart}`;
}

export async function fetchPaymobGatewayStatus(): Promise<PaymobStatusResponse> {
  try {
    const res = await fetch('/api/payments/paymob/status');
    if (!res.ok) {
      return { configured: false, mode: 'unconfigured', missingKeysCount: 4 };
    }
    return (await res.json()) as PaymobStatusResponse;
  } catch {
    return { configured: false, mode: 'unconfigured', missingKeysCount: 4 };
  }
}

export async function createPaymobCheckoutIntention(
  input: CreatePaymobIntentionInput
): Promise<CreatePaymobIntentionResult> {
  try {
    const idToken = await auth.currentUser?.getIdToken().catch(() => '');
    if (!idToken) {
      return {
        ok: false,
        errorCode: 'AUTH_REQUIRED',
        messageAr: 'يلزم تسجيل الدخول بحسابك أولاً لإتمام الدفع بالبطاقة عبر Paymob.',
      };
    }

    const res = await fetch('/api/payments/paymob/create-intention', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        orderId: input.orderId,
        orderNumber: input.orderNumber,
        amountEgp: input.amountEgp,
        customerName: input.customerName,
        email: input.email,
        phone: input.phone,
        address: input.address,
        returnUrl: input.returnUrl || buildPaymobReturnUrl(input.orderId),
      }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      checkoutUrl?: string;
      intentionId?: string;
      mode?: 'live' | 'test';
      error?: string;
      messageAr?: string;
    };

    if (!res.ok || !data.checkoutUrl) {
      return {
        ok: false,
        errorCode: data.error || `HTTP_${res.status}`,
        messageAr:
          data.messageAr ||
          'تعذر فتح بوابة الدفع الإلكتروني Paymob حالياً. يمكنك المحاولة مرة أخرى من صفحة تتبع الطلبات.',
      };
    }

    return {
      ok: true,
      checkoutUrl: data.checkoutUrl,
      intentionId: data.intentionId,
      mode: data.mode,
    };
  } catch {
    return {
      ok: false,
      errorCode: 'NETWORK_ERROR',
      messageAr:
        'تعذر الاتصال بخادم الدفع حالياً — تم حفظ طلبك ويمكنك إتمام الدفع من صفحة تتبع الطلبات.',
    };
  }
}

/**
 * Extracts Paymob Unified Checkout redirect query parameters if present in the URL.
 * Returns null if the current URL is not a Paymob redirect callback.
 */
export function extractPaymobCallbackParamsFromUrl(): Record<string, string> | null {
  if (typeof window === 'undefined' || !window.location.search) return null;
  const search = new URLSearchParams(window.location.search);
  const hasHmac = search.has('hmac');
  const hasTxnId = search.has('id');
  const hasSuccess = search.has('success');
  if (!hasHmac || !hasTxnId || !hasSuccess) return null;

  const params: Record<string, string> = {};
  search.forEach((value, key) => {
    params[key] = value;
  });
  return params;
}

export async function verifyPaymobCallbackParams(
  params: Record<string, string>,
  expectedAmountEgp?: number
): Promise<PaymobCallbackVerifyResult> {
  try {
    const res = await fetch('/api/payments/paymob/verify-callback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ params, expectedAmountEgp }),
    });
    const data = (await res.json().catch(() => ({}))) as PaymobCallbackVerifyResult;
    if (!res.ok) {
      return {
        verified: false,
        error: data.error || `HTTP_${res.status}`,
        messageAr: data.messageAr || 'تعذر التحقق من حالة عملية الدفع.',
      };
    }
    return data;
  } catch {
    return {
      verified: false,
      error: 'NETWORK_ERROR',
      messageAr: 'تعذر الاتصال بالخادم للتحقق من عملية الدفع.',
    };
  }
}

export async function inquirePaymobTransaction(
  orderId: string,
  transactionId: string
): Promise<PaymobInquiryResult> {
  try {
    const idToken = await auth.currentUser?.getIdToken().catch(() => '');
    if (!idToken) {
      return {
        ok: false,
        error: 'AUTH_REQUIRED',
        messageAr: 'يلزم تسجيل الدخول بحساب مشرف موثّق للتحقق من معاملة Paymob.',
      };
    }

    const res = await fetch('/api/payments/paymob/inquiry', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ orderId, transactionId }),
    });
    const data = (await res.json().catch(() => ({}))) as PaymobInquiryResult;
    if (!res.ok) {
      return {
        ok: false,
        error: data.error || `HTTP_${res.status}`,
        messageAr: data.messageAr || 'تعذر التحقق من العملية لدى Paymob حالياً.',
      };
    }
    return data;
  } catch {
    return {
      ok: false,
      error: 'NETWORK_ERROR',
      messageAr: 'تعذر الاتصال بالخادم للتحقق من معاملة Paymob.',
    };
  }
}

export interface PaymobOrderWebhookCheckResult {
  ok: boolean;
  found: boolean;
  paid?: boolean;
  pending?: boolean;
  amountMismatch?: boolean;
  transactionId?: string;
  amountEgp?: number;
  cardBrand?: string;
  cardLast4?: string;
  error?: string;
}

export async function checkPaymobWebhookOrderStatus(
  orderId: string,
  collection: 'orders' | 'servicePayments' = 'orders',
  expectedAmountEgp?: number
): Promise<PaymobOrderWebhookCheckResult> {
  try {
    const idToken = await auth.currentUser?.getIdToken().catch(() => '');
    if (!idToken) {
      return { ok: false, found: false, error: 'AUTH_REQUIRED' };
    }
    const res = await fetch('/api/payments/paymob/check-order', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ orderId, collection, expectedAmountEgp }),
    });
    const data = (await res.json().catch(() => ({}))) as Partial<PaymobOrderWebhookCheckResult>;
    if (!res.ok) {
      return { ok: false, found: false, error: data.error || `HTTP_${res.status}` };
    }
    return {
      ok: Boolean(data.ok),
      found: Boolean(data.found),
      paid: data.paid,
      pending: data.pending,
      amountMismatch: data.amountMismatch,
      transactionId: data.transactionId,
      amountEgp: data.amountEgp,
      cardBrand: data.cardBrand,
      cardLast4: data.cardLast4,
    };
  } catch {
    return { ok: false, found: false, error: 'NETWORK_ERROR' };
  }
}

