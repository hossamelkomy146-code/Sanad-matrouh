import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { Building2, Check, Copy, CreditCard, QrCode, Share2, ShieldCheck } from 'lucide-react';
import { EmployeeVerification, UserProfile } from '../types';
import { shareAppContent, triggerHaptic } from '../utils/appExperience';

interface DigitalEmployeeCardProps {
  userUid: string;
  userProfile: UserProfile | null;
  userDisplayName: string | null;
  employeeVerification: EmployeeVerification | null;
}

export function DigitalEmployeeCard({
  userUid,
  userProfile,
  userDisplayName,
  employeeVerification,
}: DigitalEmployeeCardProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  const memberCode = useMemo(() => {
    const clean = userUid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    return `SND-${clean.slice(0, 8).padEnd(8, '0')}`;
  }, [userUid]);

  const holderName =
    userProfile?.fullName?.trim() || userDisplayName?.trim() || 'عضو متجر سند';
  const hasCompany = Boolean(userProfile?.companyName?.trim());
  const companyName = userProfile?.companyName?.trim() || 'عميل فردي (بدون شركة)';
  const phone = userProfile?.phone?.trim() || '';
  const isVerified = employeeVerification?.status === 'verified';
  const isPending = employeeVerification?.status === 'pending';

  const qrPayload = useMemo(() => {
    const statusTag = isVerified ? 'VERIFIED' : isPending ? 'PENDING' : 'STANDARD';
    return `SANAD-ID:${memberCode}|NAME:${holderName}|CO:${companyName}|ST:${statusTag}${
      phone ? `|TEL:${phone}` : ''
    }`;
  }, [memberCode, holderName, companyName, isVerified, isPending, phone]);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(qrPayload, {
      width: 220,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#13202C',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [qrPayload]);

  async function handleCopyCode() {
    try {
      await navigator.clipboard.writeText(memberCode);
      triggerHaptic('light');
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  }

  async function handleShareCard() {
    const outcome = await shareAppContent({
      title: `بطاقة عضوية سند — ${holderName}`,
      text: `رقم عضوية سند: ${memberCode}\nالشركة: ${companyName}\nالحالة: ${
        isVerified ? 'موظف موثّق ✓' : 'عضو مسجل'
      }`,
      url: typeof window !== 'undefined' ? window.location.origin : undefined,
    });
    if (outcome === 'shared') {
      setShareFeedback('تمت مشاركة بيانات البطاقة بنجاح.');
    } else if (outcome === 'copied') {
      setShareFeedback('تم نسخ بيانات البطاقة للحافظة ✓');
    }
    if (outcome === 'shared' || outcome === 'copied') {
      window.setTimeout(() => setShareFeedback(null), 2400);
    }
  }

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#13202C] text-[#F59E0B] flex items-center justify-center shrink-0">
            <CreditCard className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-[#13202C]">
              بطاقة عضوية الموظف الرقمية (QR)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              أبرز رمز QR عند الاستلام أو في فروع شركاء سند للتحقق الفوري من عضويتك
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleShareCard}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#13202C] bg-[#F8F9FA] border border-slate-200 hover:border-[#C86D24] hover:text-[#C86D24] rounded-lg transition-colors cursor-pointer"
        >
          <Share2 className="w-3.5 h-3.5" />
          <span>مشاركة البطاقة</span>
        </button>
      </div>

      {/* Metallic Dark-Navy & Gold Digital Card */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-bl from-[#13202C] via-[#1B2F42] to-[#0E1822] text-white p-5 sm:p-6 border border-[#C86D24]/40 shadow-lg">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -left-16 w-48 h-48 rounded-full bg-[#C86D24]/15 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 -right-12 w-44 h-44 rounded-full bg-amber-400/10 blur-2xl"
        />

        <div className="relative flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
          <div className="space-y-3 min-w-0 flex-1">
            <div className="flex items-center gap-2.5">
              <img
                src="/pwa-192x192-v2.png"
                alt="شعار سند"
                className="w-11 h-11 rounded-full bg-white p-0.5 object-contain border border-amber-300/70 shadow-sm shrink-0"
              />
              <div>
                <div className="font-display text-sm font-extrabold tracking-wide text-amber-300">
                  سند · SANAD
                </div>
                <div className="text-[11px] text-slate-300">
                  {hasCompany ? 'بطاقة عضوية الموظفين المعتمدة' : 'بطاقة عميل متجر سند'}
                </div>
              </div>
            </div>

            <div className="space-y-1 pt-1">
              <div className="font-display text-lg sm:text-xl font-bold text-white leading-snug">
                {holderName}
              </div>
              <div className="inline-flex items-center gap-1.5 text-xs text-slate-200">
                <Building2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>{companyName}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                  isVerified
                    ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40'
                    : isPending
                    ? 'bg-amber-500/20 text-amber-200 border-amber-400/40'
                    : 'bg-white/10 text-slate-200 border-white/20'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>
                  {isVerified
                    ? 'موظف موثّق — الرصيد مفعّل'
                    : isPending
                    ? 'التوثيق قيد المراجعة'
                    : 'عضو مسجل'}
                </span>
              </span>

              <button
                type="button"
                onClick={handleCopyCode}
                title="نسخ رقم العضوية"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 font-mono-nums text-xs font-bold text-amber-200 transition-colors cursor-pointer"
              >
                <span dir="ltr">{memberCode}</span>
                {copiedCode ? (
                  <Check className="w-3.5 h-3.5 text-emerald-300" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-slate-300" />
                )}
              </button>
            </div>
          </div>

          {/* Scannable QR Box — always crisp white surface even in Dark Mode */}
          <div className="sanad-light-surface bg-white p-2.5 rounded-2xl shadow-md shrink-0 self-center sm:self-auto flex flex-col items-center gap-1.5">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`رمز QR لعضوية ${holderName}`}
                className="w-28 h-28 sm:w-32 sm:h-32 rounded-lg block"
              />
            ) : (
              <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400">
                <QrCode className="w-10 h-10" />
              </div>
            )}
            <span className="font-mono-nums text-[10px] font-bold text-[#13202C] tracking-wider">
              {memberCode}
            </span>
          </div>
        </div>
      </div>

      {shareFeedback && (
        <p className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
          {shareFeedback}
        </p>
      )}
    </div>
  );
}
