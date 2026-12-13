import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { Banknote, Building2, CheckCircle2, CreditCard, ShieldAlert, Smartphone } from 'lucide-react';
import { db } from '../lib/firebase';
import { PaymentMethod, ServicePaymentStatus, ServicePaymentType } from '../types';
import { formatEGP } from '../utils/pricing';
import { buildServicePaymentDocId } from '../utils/servicePayments';

interface ProviderCollectionBadgeProps {
  paymentMethod?: PaymentMethod;
  amountEgp?: number;
  onlinePaymentStatus?: string;
  transferVerificationStatus?: string;
  serviceType?: ServicePaymentType;
  requestId?: string;
  compact?: boolean;
}

/**
 * Displays a clear, high-contrast payment collection directive for field providers
 * (drivers, couriers, nurses, cleaning teams, craftsmen, water tanker drivers)
 * so they immediately know whether to collect cash or skip cash collection.
 * When `serviceType` + `requestId` are passed for a service booking, it subscribes
 * live to the zero-PII `servicePaymentStatuses/{paymentDocId}` doc so providers
 * immediately see confirmed paid or rejected states.
 */
export function ProviderCollectionBadge({
  paymentMethod = 'cod',
  amountEgp = 0,
  onlinePaymentStatus,
  transferVerificationStatus,
  serviceType,
  requestId,
  compact = false,
}: ProviderCollectionBadgeProps) {
  const [liveServiceStatus, setLiveServiceStatus] = useState<ServicePaymentStatus | null>(null);
  const shouldSubscribeLive =
    (paymentMethod === 'visa' || paymentMethod === 'instapay_wallet') &&
    Boolean(serviceType) &&
    Boolean(requestId) &&
    !onlinePaymentStatus &&
    !transferVerificationStatus;

  useEffect(() => {
    if (!shouldSubscribeLive || !serviceType || !requestId) {
      setLiveServiceStatus(null);
      return;
    }
    const docId = buildServicePaymentDocId(serviceType, requestId);
    const unsub = onSnapshot(
      doc(db, 'servicePaymentStatuses', docId),
      (snap) => {
        if (snap.exists()) {
          const st = snap.data()?.paymentStatus as ServicePaymentStatus | undefined;
          setLiveServiceStatus(st || null);
        } else {
          setLiveServiceStatus(null);
        }
      },
      () => {
        // Silent fallback if doc does not exist yet
      }
    );
    return () => unsub();
  }, [shouldSubscribeLive, serviceType, requestId]);

  const effectiveOnlineStatus =
    onlinePaymentStatus || (liveServiceStatus === 'paid' ? 'paid' : undefined);
  const effectiveTransferStatus =
    transferVerificationStatus ||
    (liveServiceStatus === 'paid'
      ? 'verified'
      : liveServiceStatus === 'rejected'
        ? 'rejected'
        : liveServiceStatus === 'pending_review'
          ? 'pending_review'
          : undefined);

  const padClass = compact ? 'px-2 py-0.5 text-[11px]' : 'px-3 py-1.5 text-xs';

  if (paymentMethod === 'salary' || paymentMethod === 'installment3') {
    return (
      <div
        className={`inline-flex items-center gap-1.5 rounded-lg font-bold bg-emerald-50 text-emerald-900 border border-emerald-200 ${padClass}`}
      >
        <Building2 className="w-3.5 h-3.5 shrink-0 text-emerald-700" />
        <span>
          {paymentMethod === 'installment3'
            ? 'تقسيط 3 شهور من المرتب — لا تحصّل كاش'
            : 'خصم من الراتب — لا تحصّل كاش'}
        </span>
      </div>
    );
  }

  if (paymentMethod === 'visa') {
    const isPaid = effectiveOnlineStatus === 'paid';
    if (isPaid) {
      return (
        <div
          className={`inline-flex items-center gap-1.5 rounded-lg font-bold bg-emerald-600 text-white border border-emerald-700 ${padClass}`}
        >
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>مدفوع بالفيزا ✓ — لا تحصّل نقداً</span>
        </div>
      );
    }
    return (
      <div
        className={`inline-flex items-center gap-1.5 rounded-lg font-bold bg-sky-50 text-sky-900 border border-sky-200 ${padClass}`}
      >
        <CreditCard className="w-3.5 h-3.5 shrink-0 text-sky-700" />
        <span>دفع بالفيزا — لا تحصّل كاش إلا بتوجيه المشرف</span>
      </div>
    );
  }

  if (paymentMethod === 'instapay_wallet') {
    const isVerified =
      effectiveTransferStatus === 'verified' || effectiveOnlineStatus === 'paid';
    if (isVerified) {
      return (
        <div
          className={`inline-flex items-center gap-1.5 rounded-lg font-bold bg-emerald-600 text-white border border-emerald-700 ${padClass}`}
        >
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>مدفوع إنستا باي / محفظة ✓ — لا تحصّل نقداً</span>
        </div>
      );
    }
    const isRejected = effectiveTransferStatus === 'rejected';
    return (
      <div
        className={`inline-flex items-center gap-1.5 rounded-lg font-bold border ${
          isRejected
            ? 'bg-rose-50 text-rose-900 border-rose-300'
            : 'bg-indigo-50 text-indigo-900 border-indigo-200'
        } ${padClass}`}
      >
        {isRejected ? (
          <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-rose-600" />
        ) : (
          <Smartphone className="w-3.5 h-3.5 shrink-0 text-indigo-700" />
        )}
        <span>
          {isRejected
            ? 'تحويل إلكتروني مرفوض — راجع المشرف قبل التسليم'
            : effectiveTransferStatus === 'pending_review'
              ? 'إيصال تحويل قيد مراجعة المشرف — لا تحصّل كاش إلا بتأكيد المشرف'
              : 'تحويل إنستا باي / محفظة — لا تحصّل كاش إلا بتأكيد المشرف'}
        </span>
      </div>
    );
  }

  return (
    <div
      className={`inline-flex items-center gap-1.5 rounded-lg font-bold bg-amber-50 text-amber-950 border border-amber-300 ${padClass}`}
    >
      <Banknote className="w-3.5 h-3.5 shrink-0 text-amber-700" />
      <span>
        تحصيل كاش من العميل{amountEgp > 0 ? `: ${formatEGP(amountEgp)}` : ''}
      </span>
    </div>
  );
}
