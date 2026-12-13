import { useState } from 'react';
import { Check, Printer, Share2, X } from 'lucide-react';
import { SANAD_LOGO_URL } from '../data/brandingData';
import { Order, ORDER_STATUS_META, PAYMENT_METHOD_LABELS } from '../types';
import { formatEGP } from '../utils/pricing';
import { isNativePlatform } from '../utils/nativeAndroid';

interface InvoiceModalProps {
  order: Order | null;
  onClose: () => void;
}

export function InvoiceModal({ order, onClose }: InvoiceModalProps) {
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  if (!order) return null;
  const currentOrder = order;

  const statusMeta = ORDER_STATUS_META[currentOrder.status] ?? {
    label: currentOrder.status || 'قيد المراجعة',
    bgClass: 'bg-slate-100 border-slate-200',
    textClass: 'text-slate-700',
    stepIndex: 0,
  };
  const paymentMeta = PAYMENT_METHOD_LABELS[currentOrder.paymentMethod] ?? {
    label: currentOrder.paymentMethod || 'غير محدد',
    subtitle: '',
    shortLabel: currentOrder.paymentMethod || '',
  };
  const createdDate =
    (currentOrder.createdAt as { toDate?: () => Date })?.toDate?.()?.toLocaleDateString('ar-EG', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }) ?? new Date().toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' });

  const itemsSum =
    Math.round(currentOrder.items.reduce((sum, item) => sum + item.lineFinalTotal, 0) * 100) / 100;
  const promoDiscount = currentOrder.promoDiscount ?? 0;
  const codShippingFee =
    typeof currentOrder.codShippingFee === 'number' && currentOrder.codShippingFee > 0
      ? currentOrder.codShippingFee
      : 0;
  const rawRewardSavings =
    Math.round((itemsSum + codShippingFee - promoDiscount - currentOrder.finalTotal) * 100) / 100;
  const rewardOrExtraSavings = rawRewardSavings >= 0.5 ? rawRewardSavings : 0;
  const isNative = isNativePlatform();

  function buildPlainInvoiceText(): string {
    const lines = [
      'فاتورة مبيعات — متجر سند (SANAD)',
      `رقم الفاتورة: ${currentOrder.orderNumber}`,
      `التاريخ: ${createdDate}`,
      `الحالة: ${statusMeta.label}`,
      `العميل: ${currentOrder.customerName}`,
      ...(currentOrder.companyName?.trim() ? [`الشركة: ${currentOrder.companyName}`] : []),
      `العنوان: ${currentOrder.detailedAddress}`,
      `الهاتف: ${currentOrder.phone}`,
      `طريقة السداد: ${paymentMeta.label}`,
      '--- الأصناف ---',
      ...currentOrder.items.map(
        (it, idx) => `${idx + 1}. ${it.name} × ${it.quantity} = ${formatEGP(it.lineFinalTotal)}`
      ),
      '--- الإجمالي ---',
      ...(rewardOrExtraSavings > 0
        ? [`توفير المكافآت: -${formatEGP(rewardOrExtraSavings)}`]
        : []),
      ...(promoDiscount > 0 ? [`خصم الكوبون: -${formatEGP(promoDiscount)}`] : []),
      ...(codShippingFee > 0
        ? [
            `مصاريف الشحن والتوصيل: +${formatEGP(codShippingFee)}${
              currentOrder.shippingFeeNote ? ` (${currentOrder.shippingFeeNote})` : ''
            }`,
          ]
        : currentOrder.shippingFeeNote
          ? [`مصاريف الشحن والتوصيل: مجاناً (${currentOrder.shippingFeeNote})`]
          : []),
      `الإجمالي النهائي: ${formatEGP(currentOrder.finalTotal)}`,
      ...(currentOrder.paymentMethod === 'installment3'
        ? [`القسط الشهري: ${formatEGP(currentOrder.monthlyInstallment)} × 3 شهور`]
        : []),
    ];
    return lines.join('\n');
  }

  async function handleShareOrCopyInvoice() {
    const text = buildPlainInvoiceText();
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({
          title: `فاتورة سند — ${currentOrder.orderNumber}`,
          text,
        });
        setShareFeedback('تمت مشاركة الفاتورة ✓');
        window.setTimeout(() => setShareFeedback(null), 2800);
        return;
      }
    } catch {
      // Fall back to clipboard if share sheet cancelled or unsupported
    }
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setShareFeedback('تم نسخ الفاتورة ✓');
        window.setTimeout(() => setShareFeedback(null), 2800);
        return;
      }
    } catch {
      // Ignore clipboard failures
    }
    setShareFeedback('يمكنك حفظ الفاتورة بلقطة شاشة أو الطباعة');
    window.setTimeout(() => setShareFeedback(null), 3200);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`فاتورة الطلب ${order.orderNumber}`}
    >
      <div
        className="fixed inset-0 bg-[#13202C]/60 backdrop-blur-[1px] no-print"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden my-auto">
        {/* Top Modal Action Bar (hidden when printing) */}
        <div className="no-print px-5 py-3.5 bg-[#F8F9FA] border-b border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
          <div className="text-xs font-bold text-[#13202C]">
            معاينة الفاتورة الرسمية — <span className="font-mono-nums">{order.orderNumber}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleShareOrCopyInvoice()}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                isNative
                  ? 'bg-[#13202C] text-white hover:bg-[#C86D24]'
                  : 'bg-white border border-slate-200 text-[#13202C] hover:border-[#C86D24]'
              }`}
            >
              {shareFeedback ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Share2 className="w-3.5 h-3.5 text-[#C86D24]" />
              )}
              <span>{shareFeedback || (isNative ? 'مشاركة / نسخ الفاتورة' : 'نسخ / مشاركة')}</span>
            </button>
            {!isNative && (
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#13202C] text-white text-xs font-semibold rounded-lg hover:bg-[#C86D24] transition-colors whitespace-nowrap cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>طباعة / حفظ كـ PDF</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق الفاتورة"
              className="p-2 text-slate-500 hover:text-[#13202C] rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Invoice Sheet */}
        <div className="sanad-invoice-printable p-6 sm:p-8 space-y-6 bg-white max-h-[82vh] overflow-y-auto">
          {/* Header with Official Logo & Company Details */}
          <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b-2 border-[#13202C]">
            <div className="flex items-center gap-3">
              <div className="w-24 h-14 px-1.5 py-1 rounded-xl bg-white sanad-light-surface overflow-hidden flex items-center justify-center shrink-0">
                <img
                  src={SANAD_LOGO_URL}
                  alt="شعار متجر سند"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain object-center"
                />
              </div>
              <div>
                <h2 className="font-display text-xl font-extrabold text-[#13202C]">متجر سند (SANAD)</h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  شركة سند للتوريدات والتجارة الإلكترونية — تأسست عام 2022
                </p>
                <p className="text-[11px] font-semibold text-[#C86D24] mt-0.5">
                  طبقاً لأحكام الشريعة الإسلامية
                </p>
              </div>
            </div>

            <div className="text-right sm:text-left space-y-1 text-xs">
              <div className="font-display text-sm font-bold text-[#13202C]">فاتورة مبيعات</div>
              <div>
                <span className="text-slate-500">رقم الفاتورة: </span>
                <strong className="font-mono-nums text-[#13202C]">{order.orderNumber}</strong>
              </div>
              <div>
                <span className="text-slate-500">التاريخ: </span>
                <span className="text-[#13202C]">{createdDate}</span>
              </div>
              <div>
                <span className="text-slate-500">الحالة: </span>
                <span className="font-semibold text-[#13202C]">{statusMeta.label}</span>
              </div>
            </div>
          </div>

          {/* Customer & Payment Information Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#F8F9FA] border border-slate-200 rounded-xl p-4 text-xs">
            <div className="space-y-1">
              <div className="text-[11px] font-bold text-slate-500 uppercase">بيانات العميل والشركة</div>
              <div className="font-bold text-[#13202C] text-sm">{order.customerName}</div>
              {order.companyName?.trim() ? (
                <div className="text-slate-700">الشركة: {order.companyName}</div>
              ) : (
                <div className="text-slate-500">نوع الحساب: عميل فردي (دفع عند الاستلام)</div>
              )}
              <div className="text-slate-600">العنوان: {order.detailedAddress}</div>
              <div className="text-slate-600">
                الهاتف:{' '}
                <span dir="ltr" className="font-mono-nums font-medium text-[#13202C]">
                  {order.phone}
                </span>
              </div>
            </div>

            <div className="space-y-1 sm:border-r sm:border-slate-200 sm:pr-4">
              <div className="text-[11px] font-bold text-slate-500 uppercase">تفاصيل خطة السداد</div>
              <div className="font-bold text-[#13202C] text-sm">
                {paymentMeta.label}
              </div>
              {paymentMeta.subtitle && (
                <div className="text-slate-600">{paymentMeta.subtitle}</div>
              )}
              {order.paymentMethod === 'installment3' && (
                <div className="text-[#C86D24] font-semibold font-mono-nums pt-0.5">
                  القسط الشهري: {formatEGP(order.monthlyInstallment)} × 3 شهور
                </div>
              )}
              {order.notes && (
                <div className="text-slate-500 pt-1">ملاحظات العميل: {order.notes}</div>
              )}
            </div>
          </div>

          {/* Itemized Products Table (Direct Final Prices Only — No Internal Breakdown) */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-right border-collapse text-xs">
              <thead>
                <tr className="bg-[#13202C] text-white">
                  <th className="py-2.5 px-3 font-semibold">#</th>
                  <th className="py-2.5 px-3 font-semibold">الصنف</th>
                  <th className="py-2.5 px-3 font-semibold">الوحدة / الوزن</th>
                  <th className="py-2.5 px-3 font-semibold text-center">الكمية</th>
                  <th className="py-2.5 px-3 font-semibold">سعر الوحدة</th>
                  <th className="py-2.5 px-3 font-semibold text-left">الإجمالي</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {order.items.map((item, idx) => (
                  <tr key={`${item.productId}-${idx}`} className="bg-white">
                    <td className="py-2.5 px-3 font-mono-nums text-slate-500">{idx + 1}</td>
                    <td className="py-2.5 px-3 font-semibold text-[#13202C]">{item.name}</td>
                    <td className="py-2.5 px-3 text-slate-600">{item.unitLabel || 'قطعة'}</td>
                    <td className="py-2.5 px-3 text-center font-mono-nums">{item.quantity}</td>
                    <td className="py-2.5 px-3 font-mono-nums text-slate-700">
                      {formatEGP(item.unitFinalPrice)}
                    </td>
                    <td className="py-2.5 px-3 font-mono-nums font-bold text-[#13202C] text-left">
                      {formatEGP(item.lineFinalTotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals Summary */}
          <div className="flex justify-end">
            <div className="w-full sm:w-80 space-y-2 text-xs bg-[#F8F9FA] border border-slate-200 rounded-xl p-4">
              <div className="flex items-center justify-between text-slate-600">
                <span>إجمالي الأصناف ({order.totalUnits} وحدة)</span>
                <span className="font-mono-nums font-semibold text-[#13202C]">
                  {formatEGP(itemsSum)}
                </span>
              </div>

              {rewardOrExtraSavings > 0 && (
                <div className="flex items-center justify-between text-emerald-700 font-semibold">
                  <span>توفير مكافآت السلة والشحن المجاني</span>
                  <span className="font-mono-nums">- {formatEGP(rewardOrExtraSavings)}</span>
                </div>
              )}

              {promoDiscount > 0 && (
                <div className="flex items-center justify-between text-emerald-700 font-semibold">
                  <span>
                    خصم الكوبون {order.promoCode ? `(${order.promoCode})` : ''}
                  </span>
                  <span className="font-mono-nums">- {formatEGP(promoDiscount)}</span>
                </div>
              )}

              {codShippingFee > 0 ? (
                <div className="space-y-0.5">
                  <div className="flex items-center justify-between text-[#9A4E12] font-bold">
                    <span>مصاريف الشحن والتوصيل</span>
                    <span className="font-mono-nums">+ {formatEGP(codShippingFee)}</span>
                  </div>
                  {order.shippingFeeNote && (
                    <div className="text-[11px] text-slate-500">
                      ملاحظة الشحن: {order.shippingFeeNote}
                    </div>
                  )}
                </div>
              ) : order.shippingFeeNote ? (
                <div className="space-y-0.5">
                  <div className="flex items-center justify-between text-emerald-700 font-bold">
                    <span>مصاريف الشحن والتوصيل</span>
                    <span className="font-mono-nums">مجاناً ({formatEGP(0)})</span>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    ملاحظة الشحن: {order.shippingFeeNote}
                  </div>
                </div>
              ) : null}

              <div className="pt-2.5 border-t border-slate-300 flex items-center justify-between text-sm">
                <span className="font-bold text-[#13202C]">الإجمالي النهائي الشامل</span>
                <span className="font-mono-nums text-lg font-extrabold text-[#13202C]">
                  {formatEGP(order.finalTotal)}
                </span>
              </div>

              {order.paymentMethod === 'installment3' && (
                <div className="flex items-center justify-between text-[11px] font-semibold text-[#C86D24]">
                  <span>قيمة القسط الشهري (3 دفعات)</span>
                  <span className="font-mono-nums">{formatEGP(order.monthlyInstallment)} / شهر</span>
                </div>
              )}
            </div>
          </div>

          {/* Invoice Footer Note */}
          <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-500">
            <span>
              تم إصدار هذه الفاتورة إلكترونياً من منصة سند — شركة سند للتوريدات والتجارة الإلكترونية.
            </span>
            <span className="font-semibold text-[#13202C]">شكراً لثقتكم في سند</span>
          </div>
        </div>
      </div>
    </div>
  );
}
