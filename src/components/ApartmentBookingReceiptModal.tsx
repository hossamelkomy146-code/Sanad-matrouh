import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Building2,
  Calendar,
  CheckCircle2,
  Copy,
  MapPin,
  Printer,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import {
  APARTMENT_BOOKING_PERIOD_LABELS,
  APARTMENT_BOOKING_STATUS_META,
  ApartmentBookingPeriod,
  ApartmentBookingStatus,
} from '../types';
import { formatEGP } from '../utils/pricing';
import { getPeriodUnitLabel } from './SanadApartmentsWantedSection';

export interface PrintableApartmentReceiptData {
  bookingNumber: string;
  listingNumber: string;
  apartmentTitle: string;
  cityArea: string;
  bookingType: ApartmentBookingPeriod;
  checkInDate: string;
  checkOutDate: string;
  durationCount: number;
  guestsCount: number;
  status: ApartmentBookingStatus;
  partyLabel: string;
  partyRoleTitle: string;
  amountLabel: string;
  amountEgp: number;
  supervisorNote?: string;
}

interface ApartmentBookingReceiptModalProps {
  receipt: PrintableApartmentReceiptData | null;
  onClose: () => void;
}

export function ApartmentBookingReceiptModal({
  receipt,
  onClose,
}: ApartmentBookingReceiptModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!receipt) {
      setQrDataUrl('');
      return;
    }
    let cancelled = false;
    const payload = `SANAD-APT|${receipt.bookingNumber}|${receipt.listingNumber}|${receipt.checkInDate}->${receipt.checkOutDate}|${receipt.status}`;
    QRCode.toDataURL(payload, {
      width: 140,
      margin: 1,
      color: { dark: '#13202C', light: '#FFFFFF' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [receipt]);

  if (!receipt) return null;

  const statusMeta = APARTMENT_BOOKING_STATUS_META[receipt.status];
  const periodLabel = APARTMENT_BOOKING_PERIOD_LABELS[receipt.bookingType];
  const durationUnit = getPeriodUnitLabel(receipt.bookingType, receipt.durationCount);

  const handleCopySummary = async () => {
    const text = [
      `إيصال حجز شقة — سند مرسى مطروح`,
      `رقم الحجز المرجعي: #${receipt.bookingNumber}`,
      `الشقة: ${receipt.apartmentTitle} (#${receipt.listingNumber})`,
      `المنطقة: ${receipt.cityArea}`,
      `نوع التأجير: ${periodLabel} (${receipt.durationCount} ${durationUnit})`,
      `الدخول: ${receipt.checkInDate} | الخروج: ${receipt.checkOutDate}`,
      `عدد الأفراد: ${receipt.guestsCount}`,
      `${receipt.amountLabel}: ${formatEGP(receipt.amountEgp)}`,
      `الحالة: ${statusMeta.labelAr}`,
      `ملاحظة: جميع الحجوزات والتمديدات محمية وحصرية عبر تطبيق سند فقط.`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Ignore clipboard failures in restricted iframes
    }
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 bg-[#13202C]/65 flex items-center justify-center p-4 overflow-y-auto print:bg-white print:p-0"
      role="dialog"
      aria-modal="true"
      aria-label="إيصال تأكيد حجز الشقة الرقمي"
    >
      <div className="bg-white rounded-2xl border border-slate-200 max-w-xl w-full shadow-2xl overflow-hidden my-auto print:shadow-none print:border-0">
        {/* Top Action Bar (hidden when printing) */}
        <div className="px-5 py-3.5 bg-[#13202C] text-white flex items-center justify-between gap-2 print:hidden">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#F59E0B]" />
            <span className="text-sm font-extrabold">إيصال وعقد حجز شقة رقمي موثّق</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopySummary}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold cursor-pointer"
            >
              {copied ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'تم النسخ' : 'مشاركة/نسخ'}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#C86D24] hover:bg-[#AE5D1D] text-xs font-extrabold cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>طباعة / PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="p-1.5 rounded-lg text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Document Body */}
        <div className="p-6 space-y-5">
          {/* Header with Brand + QR */}
          <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
            <div className="space-y-1">
              <div className="text-xs font-extrabold text-[#C86D24]">
                منصة سند — خدمات مرسى مطروح الموثّقة
              </div>
              <h2 className="text-lg font-extrabold text-[#13202C]">
                إيصال تأكيد حجز وحدة سكنية
              </h2>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 pt-1">
                <span>الرقم المرجعي:</span>
                <span className="font-mono font-extrabold text-[#13202C] bg-slate-100 px-2 py-0.5 rounded">
                  #{receipt.bookingNumber}
                </span>
                <span
                  className={`px-2 py-0.5 rounded border text-[11px] font-bold ${statusMeta.bgClass} ${statusMeta.textClass}`}
                >
                  {statusMeta.labelAr}
                </span>
              </div>
            </div>

            {qrDataUrl && (
              <div className="text-center shrink-0">
                <img
                  src={qrDataUrl}
                  alt="رمز التحقق الرقمي للحجز"
                  className="w-24 h-24 rounded-lg border border-slate-200 p-1 bg-white"
                />
                <div className="text-[10px] font-bold text-slate-500 mt-1">
                  كود التحقق الموثق
                </div>
              </div>
            )}
          </div>

          {/* Unit & Stay Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <div className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5 text-[#C86D24]" />
                <span>بيانات الوحدة</span>
              </div>
              <div className="font-extrabold text-[#13202C] text-sm">{receipt.apartmentTitle}</div>
              <div className="text-slate-600 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                <span>{receipt.cityArea} · كود #{receipt.listingNumber}</span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <div className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-[#C86D24]" />
                <span>فترة الإقامة ({periodLabel})</span>
              </div>
              <div className="font-bold text-[#13202C]">
                من <span className="font-mono">{receipt.checkInDate}</span> إلى{' '}
                <span className="font-mono">{receipt.checkOutDate}</span>
              </div>
              <div className="text-slate-600 flex items-center gap-2">
                <span>
                  المدة: {receipt.durationCount} {durationUnit}
                </span>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <Users className="w-3.5 h-3.5 text-slate-400" />
                  {receipt.guestsCount} أفراد
                </span>
              </div>
            </div>
          </div>

          {/* Party + Financial Summary */}
          <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs space-y-0.5">
              <div className="text-slate-600 font-semibold">{receipt.partyRoleTitle}</div>
              <div className="font-extrabold text-[#13202C] text-sm">{receipt.partyLabel}</div>
            </div>
            <div className="text-left">
              <div className="text-[11px] text-amber-900 font-bold">{receipt.amountLabel}</div>
              <div className="text-xl font-extrabold text-[#13202C] font-mono-nums">
                {formatEGP(receipt.amountEgp)}
              </div>
            </div>
          </div>

          {receipt.supervisorNote && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
              <span className="font-bold text-[#13202C]">ملاحظات مشرف سند: </span>
              {receipt.supervisorNote}
            </div>
          )}

          {/* Exclusive Terms Clause */}
          <div className="p-3.5 rounded-xl bg-slate-900 text-slate-100 text-[11px] leading-relaxed space-y-1">
            <div className="font-extrabold text-amber-300">
              شرط الحجز الحصري وحماية حقوق الطرفين — سند مرسى مطروح
            </div>
            <p>
              يُعد هذا الإيصال مرجعاً رسمياً للحجز داخل منصة سند. يلتزم المالك والمستأجر بإتمام كافة الحجوزات والتمديدات والمدفوعات حصرياً عبر التطبيق تحت إشراف إدارة سند لضمان حقوق الطرفين، وتخضع أي معاملات خارج التطبيق لإسقاط الضمانات.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
