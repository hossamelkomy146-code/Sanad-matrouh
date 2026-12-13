import { useEffect, useState } from 'react';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  DEFAULT_STORE_PAYMENT_ACCOUNTS,
  PaymentMethod,
  SanadNotificationCategory,
  SanadNotificationScope,
  SERVICE_PAYMENT_LABELS,
  ServicePaymentRecord,
  ServicePaymentStatus,
  ServicePaymentType,
  StorePaymentAccounts,
  TRANSFER_CHANNEL_LABELS,
  TransferChannel,
} from '../types';
import {
  buildServicePaymobReturnUrl,
  createPaymobCheckoutIntention,
  fetchPaymobGatewayStatus,
} from './paymob';
import { sendSanadNotification } from './sanadNotifications';
import { formatEGP } from './pricing';
import { isUploadedImageUrl } from './imageUpload';

export interface ServiceTransferDraft {
  channel: TransferChannel;
  reference: string;
  receiptUrl: string;
}

export const DEFAULT_SERVICE_TRANSFER_DRAFT: ServiceTransferDraft = {
  channel: 'instapay',
  reference: '',
  receiptUrl: '',
};

export function buildServicePaymentDocId(
  serviceType: ServicePaymentType,
  requestId: string
): string {
  const safeReq = requestId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 96);
  return `${serviceType}__${safeReq}`;
}

/**
 * Mirrors minimal, zero-PII payment status (`customerId`, `paymentMethod`, `paymentStatus`, `updatedAt`)
 * to `servicePaymentStatuses/{paymentDocId}` so field providers can see confirmed paid/rejected
 * badges in real time without ever exposing customer phone numbers or transfer receipts.
 */
export async function syncServicePaymentStatusMirror(params: {
  paymentDocId: string;
  customerId: string;
  paymentMethod: 'instapay_wallet' | 'visa';
  paymentStatus: ServicePaymentStatus;
}): Promise<void> {
  if (!params.paymentDocId || !params.customerId) return;
  try {
    await setDoc(doc(db, 'servicePaymentStatuses', params.paymentDocId), {
      customerId: params.customerId,
      paymentMethod: params.paymentMethod,
      paymentStatus: params.paymentStatus,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking mirror: primary servicePayments write already succeeded
  }
}

export function resolveSupervisorNotificationScope(serviceType: ServicePaymentType): {
  scope: SanadNotificationScope;
  category: SanadNotificationCategory;
} {
  if (serviceType === 'apartment') {
    return { scope: 'sanad_apartments', category: 'apartments' };
  }
  if (serviceType === 'home_care') {
    return { scope: 'sanad_home_care', category: 'home_care' };
  }
  if (serviceType === 'cleaning') {
    return { scope: 'sanad_cleaning', category: 'cleaning' };
  }
  if (serviceType === 'laundry') {
    return { scope: 'sanad_laundry', category: 'laundry' };
  }
  return { scope: 'all_supervisors', category: 'system' };
}

export function isElectronicOrCashPaymentMethod(method: PaymentMethod): boolean {
  return method === 'cod' || method === 'instapay_wallet' || method === 'visa';
}

export function resolveSafeServicePaymentMethod(
  selected: PaymentMethod,
  allowEmployeeCredit: boolean
): PaymentMethod {
  if (selected === 'cod' || selected === 'instapay_wallet' || selected === 'visa') {
    return selected;
  }
  if (allowEmployeeCredit && (selected === 'salary' || selected === 'installment3')) {
    return selected;
  }
  return 'cod';
}

export interface StorePaymentAccountsState extends StorePaymentAccounts {
  isConfigured: boolean;
  isLoading: boolean;
}

export function isStorePaymentAccountsConfigured(
  accounts: Partial<StorePaymentAccounts> | null | undefined,
  docExists = true
): boolean {
  if (!docExists || !accounts) return false;
  const handle = (accounts.instapayHandle || '').trim().toLowerCase();
  const wallet = (accounts.walletNumber || '').replace(/\s+/g, '');
  const hasRealHandle =
    handle.length >= 3 && handle !== DEFAULT_STORE_PAYMENT_ACCOUNTS.instapayHandle.toLowerCase();
  const hasRealWallet =
    wallet.length >= 8 &&
    wallet !== DEFAULT_STORE_PAYMENT_ACCOUNTS.walletNumber &&
    !/^0+$/.test(wallet);
  return hasRealHandle || hasRealWallet;
}

type AccountsListener = (state: StorePaymentAccountsState) => void;

let sharedAccountsState: StorePaymentAccountsState = {
  ...DEFAULT_STORE_PAYMENT_ACCOUNTS,
  isConfigured: false,
  isLoading: true,
};
const accountsListeners = new Set<AccountsListener>();
let sharedAccountsUnsub: (() => void) | null = null;

function notifyAccountsListeners() {
  for (const listener of accountsListeners) {
    listener(sharedAccountsState);
  }
}

function ensureSharedAccountsSubscription() {
  if (sharedAccountsUnsub) return;
  sharedAccountsUnsub = onSnapshot(
    doc(db, 'storeSettings', 'payment_accounts'),
    (snap) => {
      if (snap.exists()) {
        const data = snap.data() as Partial<StorePaymentAccounts>;
        const merged: StorePaymentAccounts = {
          instapayHandle: data.instapayHandle || DEFAULT_STORE_PAYMENT_ACCOUNTS.instapayHandle,
          instapayAccountName:
            data.instapayAccountName || DEFAULT_STORE_PAYMENT_ACCOUNTS.instapayAccountName,
          walletNumber: data.walletNumber || DEFAULT_STORE_PAYMENT_ACCOUNTS.walletNumber,
          walletProviderLabel:
            data.walletProviderLabel || DEFAULT_STORE_PAYMENT_ACCOUNTS.walletProviderLabel,
          notes: data.notes ?? DEFAULT_STORE_PAYMENT_ACCOUNTS.notes,
          updatedBy: data.updatedBy,
          updatedAt: data.updatedAt,
        };
        sharedAccountsState = {
          ...merged,
          isConfigured: isStorePaymentAccountsConfigured(merged, true),
          isLoading: false,
        };
      } else {
        sharedAccountsState = {
          ...DEFAULT_STORE_PAYMENT_ACCOUNTS,
          isConfigured: false,
          isLoading: false,
        };
      }
      notifyAccountsListeners();
    },
    () => {
      sharedAccountsState = {
        ...sharedAccountsState,
        isLoading: false,
      };
      notifyAccountsListeners();
    }
  );
}

/**
 * Shared singleton Firestore listener for `storeSettings/payment_accounts`.
 * Regardless of how many booking cards or modals mount simultaneously,
 * only ONE active Firestore subscription is maintained.
 */
export function useStorePaymentAccounts(): StorePaymentAccountsState {
  const [state, setState] = useState<StorePaymentAccountsState>(sharedAccountsState);

  useEffect(() => {
    accountsListeners.add(setState);
    ensureSharedAccountsSubscription();
    setState(sharedAccountsState);

    return () => {
      accountsListeners.delete(setState);
      if (accountsListeners.size === 0 && sharedAccountsUnsub) {
        sharedAccountsUnsub();
        sharedAccountsUnsub = null;
      }
    };
  }, []);

  return state;
}

export interface SaveServicePaymentParams {
  serviceType: ServicePaymentType;
  requestId: string;
  requestNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  customerAddress?: string;
  paymentMethod: PaymentMethod;
  amountEgp: number;
  transferDraft?: ServiceTransferDraft;
  serviceHash?: string;
}

export interface SaveServicePaymentOutcome {
  paymentDocId?: string;
  redirectedToPaymob?: boolean;
  noticeAr?: string;
}

/**
 * Records electronic payment metadata (`instapay_wallet` or `visa`) in the unified
 * `servicePayments/{serviceType}__{requestId}` collection and launches Paymob Unified Checkout
 * automatically if Visa is selected, amount > 0, and Paymob keys are active.
 * No-op for `cod`, `salary`, and `installment3`.
 */
export async function finalizeServicePaymentAfterBooking(
  params: SaveServicePaymentParams
): Promise<SaveServicePaymentOutcome> {
  if (params.paymentMethod !== 'instapay_wallet' && params.paymentMethod !== 'visa') {
    return {};
  }

  const paymentDocId = buildServicePaymentDocId(params.serviceType, params.requestId);
  const cleanAmount = Math.max(0, Math.round(Number(params.amountEgp) || 0));
  const cleanName = (params.customerName || 'عميل سند').trim().slice(0, 120);
  const cleanPhone = (params.customerPhone || '01000000000').trim().slice(0, 25);
  const cleanReqNum = (params.requestNumber || params.requestId).trim().slice(0, 48);

  if (params.paymentMethod === 'instapay_wallet') {
    const draft = params.transferDraft || DEFAULT_SERVICE_TRANSFER_DRAFT;
    const hasReceipt = isUploadedImageUrl(draft.receiptUrl);
    const status: ServicePaymentStatus = hasReceipt ? 'pending_review' : 'pending_transfer';

    const payload: Record<string, unknown> = {
      serviceType: params.serviceType,
      serviceLabelAr: SERVICE_PAYMENT_LABELS[params.serviceType],
      requestId: params.requestId.slice(0, 96),
      requestNumber: cleanReqNum,
      customerId: params.customerId,
      customerName: cleanName,
      customerPhone: cleanPhone,
      paymentMethod: 'instapay_wallet',
      amountEgp: cleanAmount,
      paymentStatus: status,
      transferChannel: draft.channel || 'instapay',
      transferReference: (draft.reference || '').trim().slice(0, 80),
      transferReceiptUrl: hasReceipt ? draft.receiptUrl.slice(0, 125000) : '',
      transferReviewNote: '',
      transferReviewedBy: '',
      paymobIntentionId: '',
      paymobTransactionId: '',
      paymobCardBrand: '',
      paymobCardLast4: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(doc(db, 'servicePayments', paymentDocId), payload);
    void syncServicePaymentStatusMirror({
      paymentDocId,
      customerId: params.customerId,
      paymentMethod: 'instapay_wallet',
      paymentStatus: status,
    });
    if (hasReceipt && params.customerId) {
      const target = resolveSupervisorNotificationScope(params.serviceType);
      const svcLabel = SERVICE_PAYMENT_LABELS[params.serviceType];
      const chLabel = TRANSFER_CHANNEL_LABELS[draft.channel || 'instapay'] || 'تحويل إلكتروني';
      void sendSanadNotification({
        recipientScope: target.scope,
        senderUid: params.customerId,
        category: target.category,
        title: `إيصال تحويل جديد — ${svcLabel} #${cleanReqNum}`,
        body: `أرفق العميل ${cleanName} صورة إيصال تحويل (${chLabel})${
          cleanAmount > 0 ? ` بقيمة ${formatEGP(cleanAmount)}` : ''
        } بانتظار مراجعة المشرف.`,
        targetPage: 'supervisor',
        refId: params.requestId,
      });
    }
    return {
      paymentDocId,
      noticeAr: hasReceipt
        ? 'تم إرفاق صورة إيصال التحويل وإرسالها للمشرف للتأكيد الفوري.'
        : 'يمكنك رفع صورة إيصال التحويل (إنستا باي / المحفظة) مباشرة من بطاقة طلبك بمجرد التحويل.',
    };
  }

  // Visa (Paymob)
  const visaPayload: Record<string, unknown> = {
    serviceType: params.serviceType,
    serviceLabelAr: SERVICE_PAYMENT_LABELS[params.serviceType],
    requestId: params.requestId.slice(0, 96),
    requestNumber: cleanReqNum,
    customerId: params.customerId,
    customerName: cleanName,
    customerPhone: cleanPhone,
    paymentMethod: 'visa',
    amountEgp: cleanAmount,
    paymentStatus: 'pending_visa',
    transferChannel: '',
    transferReference: '',
    transferReceiptUrl: '',
    transferReviewNote: '',
    transferReviewedBy: '',
    paymobIntentionId: '',
    paymobTransactionId: '',
    paymobCardBrand: '',
    paymobCardLast4: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  await setDoc(doc(db, 'servicePayments', paymentDocId), visaPayload);
  void syncServicePaymentStatusMirror({
    paymentDocId,
    customerId: params.customerId,
    paymentMethod: 'visa',
    paymentStatus: 'pending_visa',
  });

  if (cleanAmount <= 0) {
    return {
      paymentDocId,
      redirectedToPaymob: false,
      noticeAr:
        'تم تسجيل طلبك بطريقة الدفع بالفيزا — فور تأكيد السعر يمكنك إتمام السداد بضغطة زر من بطاقة طلبك.',
    };
  }

  const status = await fetchPaymobGatewayStatus();
  if (!status.configured) {
    return {
      paymentDocId,
      redirectedToPaymob: false,
      noticeAr:
        'تم تسجيل طلبك بنجاح بطريقة الدفع بالفيزا — بوابة الدفع الإلكتروني Paymob في انتظار التفعيل، ويمكنك إتمام السداد من بطاقة طلبك فور تفعيلها.',
    };
  }

  const returnUrl = buildServicePaymobReturnUrl(
    paymentDocId,
    params.serviceHash || (typeof window !== 'undefined' ? window.location.hash : '')
  );

  const intention = await createPaymobCheckoutIntention({
    orderId: paymentDocId,
    orderNumber: cleanReqNum,
    amountEgp: cleanAmount,
    customerName: cleanName,
    email: params.customerEmail || `${params.customerId.slice(0, 12)}@sanad.app`,
    phone: cleanPhone,
    address: params.customerAddress || 'مرسى مطروح',
    returnUrl,
  });

  if (intention.ok && intention.checkoutUrl) {
    const safeIntentionId = (intention.intentionId || `pm_${Date.now()}`).slice(0, 120);
    await setDoc(
      doc(db, 'servicePayments', paymentDocId),
      {
        paymobIntentionId: safeIntentionId,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    ).catch(() => {});
    window.location.assign(intention.checkoutUrl);
    return {
      paymentDocId,
      redirectedToPaymob: true,
    };
  }

  return {
    paymentDocId,
    redirectedToPaymob: false,
    noticeAr:
      intention.messageAr ||
      'تم حفظ طلبك بنجاح — يمكنك إعادة محاولة الدفع بالفيزا من بطاقة طلبك.',
  };
}

export async function launchServiceVisaPaymentFromCard(params: {
  serviceType: ServicePaymentType;
  requestId: string;
  requestNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  customerAddress?: string;
  amountEgp: number;
  existingRecord?: ServicePaymentRecord | null;
}): Promise<{ ok: boolean; messageAr?: string }> {
  const cleanAmount = Math.max(0, Math.round(Number(params.amountEgp) || 0));
  if (cleanAmount <= 0) {
    return {
      ok: false,
      messageAr: 'لم يتم تحديد السعر النهائي بعد — فور تأكيد السعر يمكنك إتمام الدفع بالفيزا.',
    };
  }

  const paymentDocId = buildServicePaymentDocId(params.serviceType, params.requestId);
  const status = await fetchPaymobGatewayStatus();
  if (!status.configured) {
    return {
      ok: false,
      messageAr:
        'بوابة الدفع بالبطاقة Paymob غير مفعّلة حالياً — سيتم إتاحة السداد بالفيزا فور تفعيل المفاتيح من إدارة الموقع.',
    };
  }

  const cleanName = (params.customerName || 'عميل سند').trim().slice(0, 120);
  const cleanPhone = (params.customerPhone || '01000000000').trim().slice(0, 25);
  const cleanReqNum = (params.requestNumber || params.requestId).trim().slice(0, 48);

  if (!params.existingRecord) {
    await setDoc(doc(db, 'servicePayments', paymentDocId), {
      serviceType: params.serviceType,
      serviceLabelAr: SERVICE_PAYMENT_LABELS[params.serviceType],
      requestId: params.requestId.slice(0, 96),
      requestNumber: cleanReqNum,
      customerId: params.customerId,
      customerName: cleanName,
      customerPhone: cleanPhone,
      paymentMethod: 'visa',
      amountEgp: cleanAmount,
      paymentStatus: 'pending_visa',
      transferChannel: '',
      transferReference: '',
      transferReceiptUrl: '',
      transferReviewNote: '',
      transferReviewedBy: '',
      paymobIntentionId: '',
      paymobTransactionId: '',
      paymobCardBrand: '',
      paymobCardLast4: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    void syncServicePaymentStatusMirror({
      paymentDocId,
      customerId: params.customerId,
      paymentMethod: 'visa',
      paymentStatus: 'pending_visa',
    });
  }

  const returnUrl = buildServicePaymobReturnUrl(
    paymentDocId,
    typeof window !== 'undefined' ? window.location.hash : ''
  );

  const intention = await createPaymobCheckoutIntention({
    orderId: paymentDocId,
    orderNumber: cleanReqNum,
    amountEgp: cleanAmount,
    customerName: cleanName,
    email: params.customerEmail || `${params.customerId.slice(0, 12)}@sanad.app`,
    phone: cleanPhone,
    address: params.customerAddress || 'مرسى مطروح',
    returnUrl,
  });

  if (intention.ok && intention.checkoutUrl) {
    const safeIntentionId = (intention.intentionId || `pm_${Date.now()}`).slice(0, 120);
    const updatePatch: Record<string, unknown> = {
      paymobIntentionId: safeIntentionId,
      updatedAt: serverTimestamp(),
    };
    if (!params.existingRecord || (params.existingRecord.amountEgp || 0) <= 0) {
      updatePatch.amountEgp = cleanAmount;
    }
    await setDoc(doc(db, 'servicePayments', paymentDocId), updatePatch, { merge: true }).catch(
      () => {}
    );
    window.location.assign(intention.checkoutUrl);
    return { ok: true };
  }

  return {
    ok: false,
    messageAr:
      intention.messageAr || 'تعذر فتح بوابة الدفع بالفيزا حالياً. يرجى المحاولة مرة أخرى.',
  };
}
