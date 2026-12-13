import { useMemo, useState } from 'react';
import {
  Check,
  Coffee,
  Copy,
  Download,
  MessageCircle,
  Percent,
  Printer,
  Search,
  Store,
  UtensilsCrossed,
  Wallet,
} from 'lucide-react';
import { Merchant, MerchantType, Order, Product } from '../types';
import { downloadArabicCsv, getOrderCreatedDate } from '../utils/exportUtils';
import { formatEGP } from '../utils/pricing';
import {
  buildMerchantSettlementWhatsAppMessage,
  buildWhatsAppUrl,
} from '../utils/whatsappMessages';

interface MerchantSettlementsSectionProps {
  orders: Order[];
  merchants: Merchant[];
  products: Product[];
}

interface MerchantSettlementRow {
  merchantId: string;
  shopName: string;
  ownerName: string;
  phone: string;
  businessType: MerchantType;
  ordersCount: number;
  deliveredOrdersCount: number;
  unitsSold: number;
  grossBaseSales: number;
  grossCustomerSales: number;
  commissionPercent: number;
  commissionAmount: number;
  netPayout: number;
}

const TYPE_LABEL: Record<MerchantType, string> = {
  shop: 'تاجر / متجر',
  restaurant: 'مطعم',
  cafe: 'كافيه',
};

export function MerchantSettlementsSection({
  orders,
  merchants,
  products,
}: MerchantSettlementsSectionProps) {
  const [periodFilter, setPeriodFilter] = useState<'all' | 'this_month' | 'last_month'>('all');
  const [statusScope, setStatusScope] = useState<'active' | 'delivered'>('active');
  const [typeFilter, setTypeFilter] = useState<'all' | MerchantType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [defaultCommissionPct, setDefaultCommissionPct] = useState<number>(10);
  const [customCommissionMap, setCustomCommissionMap] = useState<Record<string, number>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const periodLabel = useMemo(() => {
    const now = new Date();
    if (periodFilter === 'this_month') {
      return now.toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' });
    }
    if (periodFilter === 'last_month') {
      const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      return prev.toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' });
    }
    return 'جميع الفترات';
  }, [periodFilter]);

  const productMerchantLookup = useMemo(() => {
    const map = new Map<string, { merchantId: string; merchantShopName: string }>();
    for (const p of products) {
      if (p.merchantId) {
        map.set(p.id, {
          merchantId: p.merchantId,
          merchantShopName: p.merchantShopName || 'شريك سند',
        });
      }
    }
    return map;
  }, [products]);

  const merchantById = useMemo(() => {
    const map = new Map<string, Merchant>();
    for (const m of merchants) {
      map.set(m.id, m);
    }
    return map;
  }, [merchants]);

  const settlementRows = useMemo<MerchantSettlementRow[]>(() => {
    const now = new Date();
    const thisMonthKey = `${now.getFullYear()}-${now.getMonth()}`;
    const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonthKey = `${lastMonthDate.getFullYear()}-${lastMonthDate.getMonth()}`;

    const acc = new Map<
      string,
      {
        merchantId: string;
        shopName: string;
        ownerName: string;
        phone: string;
        businessType: MerchantType;
        orderIds: Set<string>;
        deliveredOrderIds: Set<string>;
        unitsSold: number;
        grossBaseSales: number;
        grossCustomerSales: number;
      }
    >();

    // Seed with all approved merchants so even zero-sales partners appear cleanly if searched
    for (const m of merchants) {
      if (m.status !== 'approved') continue;
      acc.set(m.id, {
        merchantId: m.id,
        shopName: m.shopName,
        ownerName: m.ownerName || m.shopName,
        phone: m.phone || '',
        businessType: m.merchantType || 'shop',
        orderIds: new Set<string>(),
        deliveredOrderIds: new Set<string>(),
        unitsSold: 0,
        grossBaseSales: 0,
        grossCustomerSales: 0,
      });
    }

    for (const order of orders) {
      if (order.status === 'cancelled') continue;
      if (statusScope === 'delivered' && order.status !== 'delivered') continue;

      const created = getOrderCreatedDate(order);
      const orderMonthKey = `${created.getFullYear()}-${created.getMonth()}`;
      if (periodFilter === 'this_month' && orderMonthKey !== thisMonthKey) continue;
      if (periodFilter === 'last_month' && orderMonthKey !== lastMonthKey) continue;

      for (const item of order.items || []) {
        const resolvedMerchantId =
          item.merchantId || productMerchantLookup.get(item.productId)?.merchantId;
        if (!resolvedMerchantId) continue;

        const merchantDoc = merchantById.get(resolvedMerchantId);
        const resolvedShopName =
          merchantDoc?.shopName ||
          item.merchantShopName ||
          productMerchantLookup.get(item.productId)?.merchantShopName ||
          'شريك سند';

        let entry = acc.get(resolvedMerchantId);
        if (!entry) {
          entry = {
            merchantId: resolvedMerchantId,
            shopName: resolvedShopName,
            ownerName: merchantDoc?.ownerName || resolvedShopName,
            phone: merchantDoc?.phone || '',
            businessType: merchantDoc?.merchantType || (item.category === 'restaurants_cafes' ? 'restaurant' : 'shop'),
            orderIds: new Set<string>(),
            deliveredOrderIds: new Set<string>(),
            unitsSold: 0,
            grossBaseSales: 0,
            grossCustomerSales: 0,
          };
          acc.set(resolvedMerchantId, entry);
        }

        entry.orderIds.add(order.id);
        if (order.status === 'delivered') {
          entry.deliveredOrderIds.add(order.id);
        }
        entry.unitsSold += item.quantity;
        entry.grossBaseSales += (item.merchantOriginalPrice ?? item.basePrice ?? 0) * item.quantity;
        entry.grossCustomerSales += item.lineFinalTotal || 0;
      }
    }

    const q = searchQuery.trim().toLowerCase();
    return Array.from(acc.values())
      .filter((row) => {
        if (typeFilter !== 'all' && row.businessType !== typeFilter) return false;
        if (q) {
          const hay = `${row.shopName} ${row.ownerName} ${row.phone}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .map((row) => {
        const pct =
          customCommissionMap[row.merchantId] !== undefined
            ? customCommissionMap[row.merchantId]
            : defaultCommissionPct;
        const safePct = Math.max(0, Math.min(50, pct));
        const grossBaseSales = Math.round(row.grossBaseSales);
        const commissionAmount = Math.round((grossBaseSales * safePct) / 100);
        const netPayout = Math.max(0, grossBaseSales - commissionAmount);

        return {
          merchantId: row.merchantId,
          shopName: row.shopName,
          ownerName: row.ownerName,
          phone: row.phone,
          businessType: row.businessType,
          ordersCount: row.orderIds.size,
          deliveredOrdersCount: row.deliveredOrderIds.size,
          unitsSold: row.unitsSold,
          grossBaseSales,
          grossCustomerSales: Math.round(row.grossCustomerSales),
          commissionPercent: safePct,
          commissionAmount,
          netPayout,
        };
      })
      .sort((a, b) => b.grossBaseSales - a.grossBaseSales || a.shopName.localeCompare(b.shopName, 'ar'));
  }, [
    orders,
    merchants,
    productMerchantLookup,
    merchantById,
    periodFilter,
    statusScope,
    typeFilter,
    searchQuery,
    defaultCommissionPct,
    customCommissionMap,
  ]);

  const totals = useMemo(() => {
    return settlementRows.reduce(
      (acc, r) => ({
        partnersWithSales: acc.partnersWithSales + (r.grossBaseSales > 0 ? 1 : 0),
        totalOrders: acc.totalOrders + r.ordersCount,
        grossBaseSales: acc.grossBaseSales + r.grossBaseSales,
        commissionAmount: acc.commissionAmount + r.commissionAmount,
        netPayout: acc.netPayout + r.netPayout,
      }),
      {
        partnersWithSales: 0,
        totalOrders: 0,
        grossBaseSales: 0,
        commissionAmount: 0,
        netPayout: 0,
      }
    );
  }, [settlementRows]);

  function handleExportCsv() {
    const headers = [
      'الفترة',
      'اسم التاجر / المطعم',
      'النوع',
      'اسم المسؤول',
      'رقم الهاتف',
      'عدد الطلبات',
      'الطلبات المكتملة',
      'الوحدات المباعة',
      'إجمالي المبيعات بسعر الشريك (ج.م)',
      'نسبة العمولة (%)',
      'قيمة عمولة سند (ج.م)',
      'صافي المستحق للتحويل (ج.م)',
    ];
    const rows = settlementRows.map((r) => [
      periodLabel,
      r.shopName,
      TYPE_LABEL[r.businessType],
      r.ownerName,
      r.phone,
      r.ordersCount,
      r.deliveredOrdersCount,
      r.unitsSold,
      r.grossBaseSales,
      r.commissionPercent,
      r.commissionAmount,
      r.netPayout,
    ]);
    rows.push([
      'الإجمالي',
      `${settlementRows.length} شريك`,
      '',
      '',
      '',
      totals.totalOrders,
      '',
      '',
      totals.grossBaseSales,
      '',
      totals.commissionAmount,
      totals.netPayout,
    ]);
    downloadArabicCsv(`sanad-merchant-settlements-${periodFilter}.csv`, headers, rows);
  }

  async function handleCopySummary(row: MerchantSettlementRow) {
    const msg = buildMerchantSettlementWhatsAppMessage({
      shopName: row.shopName,
      ownerName: row.ownerName,
      periodLabel,
      ordersCount: row.ordersCount,
      unitsSold: row.unitsSold,
      grossBaseSales: row.grossBaseSales,
      commissionPercent: row.commissionPercent,
      commissionAmount: row.commissionAmount,
      netPayout: row.netPayout,
    });
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedId(row.merchantId);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard blocked in restricted frame
    }
  }

  return (
    <section
      aria-labelledby="merchant-settlements-heading"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      {/* Header & Export Actions */}
      <div className="px-5 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-2.5">
          <Wallet className="w-5 h-5 text-[#C86D24] shrink-0 mt-0.5" />
          <div>
            <h2
              id="merchant-settlements-heading"
              className="font-display text-base font-bold text-[#13202C]"
            >
              كشف حساب وتسويات التجار والمطاعم والكافيهات
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
              حساب فوري لإجمالي مبيعات كل شريك، عمولة منصة سند، وصافي المبلغ المستحق تحويله مع إمكانية التصدير وإرسال كشف الحساب عبر واتساب
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#F8F9FA] border border-slate-200 hover:border-[#C86D24] text-[#13202C] text-xs font-semibold rounded-lg transition-colors cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-[#C86D24]" />
            <span>طباعة / PDF</span>
          </button>
          <button
            type="button"
            disabled={settlementRows.length === 0}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#13202C] hover:bg-[#C86D24] text-white text-xs font-semibold rounded-lg disabled:opacity-40 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>تصدير Excel (CSV)</span>
          </button>
        </div>
      </div>

      {/* Filters + Default Commission Rate */}
      <div className="px-5 py-3.5 bg-[#F8F9FA] border-b border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 print:hidden">
        <select
          value={periodFilter}
          onChange={(e) => setPeriodFilter(e.target.value as 'all' | 'this_month' | 'last_month')}
          className="text-xs px-3 py-2 bg-white border border-slate-200 rounded-lg font-semibold text-[#13202C] focus:outline-none focus:border-[#C86D24] cursor-pointer"
        >
          <option value="all">الفترة: الكل</option>
          <option value="this_month">الفترة: هذا الشهر</option>
          <option value="last_month">الفترة: الشهر الماضي</option>
        </select>

        <select
          value={statusScope}
          onChange={(e) => setStatusScope(e.target.value as 'active' | 'delivered')}
          className="text-xs px-3 py-2 bg-white border border-slate-200 rounded-lg font-semibold text-[#13202C] focus:outline-none focus:border-[#C86D24] cursor-pointer"
        >
          <option value="active">الطلبات النشطة (عدا الملغاة)</option>
          <option value="delivered">الطلبات المكتملة فقط (تم التوصيل)</option>
        </select>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'all' | MerchantType)}
          className="text-xs px-3 py-2 bg-white border border-slate-200 rounded-lg font-semibold text-[#13202C] focus:outline-none focus:border-[#C86D24] cursor-pointer"
        >
          <option value="all">جميع الشركاء</option>
          <option value="shop">التجار والمتاجر</option>
          <option value="restaurant">المطاعم</option>
          <option value="cafe">الكافيهات</option>
        </select>

        <label className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs">
          <Percent className="w-3.5 h-3.5 text-[#C86D24] shrink-0" />
          <span className="text-slate-500 whitespace-nowrap">العمولة الافتراضية:</span>
          <input
            type="number"
            min={0}
            max={50}
            step={0.5}
            value={defaultCommissionPct}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (Number.isFinite(v)) setDefaultCommissionPct(Math.max(0, Math.min(50, v)));
            }}
            className="w-14 font-mono-nums font-bold text-[#13202C] text-center focus:outline-none"
          />
          <span className="font-mono-nums text-slate-400">%</span>
        </label>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث باسم الشريك أو الهاتف..."
            className="w-full h-full text-xs pr-8 pl-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
          />
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-slate-200 border-b border-slate-200">
        <div className="p-4">
          <div className="text-[11px] text-slate-500">إجمالي مبيعات الشركاء ({periodLabel})</div>
          <div className="font-mono-nums text-lg font-extrabold text-[#13202C] tabular-nums mt-1">
            {formatEGP(totals.grossBaseSales)}
          </div>
        </div>
        <div className="p-4">
          <div className="text-[11px] text-slate-500">إجمالي عمولة منصة سند</div>
          <div className="font-mono-nums text-lg font-extrabold text-[#C86D24] tabular-nums mt-1">
            {formatEGP(totals.commissionAmount)}
          </div>
        </div>
        <div className="p-4">
          <div className="text-[11px] text-slate-500">صافي المستحق تحويله للشركاء</div>
          <div className="font-mono-nums text-lg font-extrabold text-emerald-700 tabular-nums mt-1">
            {formatEGP(totals.netPayout)}
          </div>
        </div>
        <div className="p-4">
          <div className="text-[11px] text-slate-500">الشركاء ذوو المبيعات / الطلبات</div>
          <div className="font-mono-nums text-lg font-bold text-[#13202C] tabular-nums mt-1">
            {totals.partnersWithSales} شريك · {totals.totalOrders} طلب
          </div>
        </div>
      </div>

      {/* Settlements Ledger Table */}
      {settlementRows.length === 0 ? (
        <div className="p-10 text-center space-y-1.5">
          <Store className="w-8 h-8 text-slate-300 mx-auto" />
          <div className="text-sm font-bold text-[#13202C]">
            لا توجد بيانات مبيعات للتجار أو المطاعم ضمن الفلتر المحدد
          </div>
          <p className="text-xs text-slate-500">
            بمجرد إتمام طلبات لمنتجات التجار أو المطاعم ستظهر التسويات والعمولات تلقائياً هنا.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse min-w-[900px]">
            <thead>
              <tr className="bg-[#F8F9FA] border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                <th className="py-3 px-4">التاجر / المطعم</th>
                <th className="py-3 px-3">الهاتف</th>
                <th className="py-3 px-3">الطلبات / الوحدات</th>
                <th className="py-3 px-3">إجمالي المبيعات</th>
                <th className="py-3 px-3">العمولة %</th>
                <th className="py-3 px-3">عمولة سند</th>
                <th className="py-3 px-3">صافي المستحق للتحويل</th>
                <th className="py-3 px-4 text-left print:hidden">إرسال كشف الحساب</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {settlementRows.map((row) => {
                const waMsg = buildMerchantSettlementWhatsAppMessage({
                  shopName: row.shopName,
                  ownerName: row.ownerName,
                  periodLabel,
                  ordersCount: row.ordersCount,
                  unitsSold: row.unitsSold,
                  grossBaseSales: row.grossBaseSales,
                  commissionPercent: row.commissionPercent,
                  commissionAmount: row.commissionAmount,
                  netPayout: row.netPayout,
                });
                const waUrl = buildWhatsAppUrl(row.phone, waMsg);

                return (
                  <tr key={row.merchantId} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <span className="w-7 h-7 rounded-lg bg-amber-50 border border-amber-200 text-[#C86D24] flex items-center justify-center shrink-0">
                          {row.businessType === 'restaurant' ? (
                            <UtensilsCrossed className="w-3.5 h-3.5" />
                          ) : row.businessType === 'cafe' ? (
                            <Coffee className="w-3.5 h-3.5" />
                          ) : (
                            <Store className="w-3.5 h-3.5" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="font-bold text-[#13202C] truncate">{row.shopName}</div>
                          <div className="text-[11px] text-slate-500">
                            {TYPE_LABEL[row.businessType]} · {row.ownerName}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono-nums text-slate-600 tabular-nums" dir="ltr">
                      {row.phone || '—'}
                    </td>
                    <td className="py-3 px-3 font-mono-nums tabular-nums">
                      <span className="font-bold text-[#13202C]">{row.ordersCount}</span> طلب
                      <span className="text-slate-400 mx-1">·</span>
                      <span className="text-slate-600">{row.unitsSold} وحدة</span>
                    </td>
                    <td className="py-3 px-3 font-mono-nums font-bold text-[#13202C] tabular-nums whitespace-nowrap">
                      {formatEGP(row.grossBaseSales)}
                    </td>
                    <td className="py-3 px-3">
                      <input
                        type="number"
                        min={0}
                        max={50}
                        step={0.5}
                        aria-label={`نسبة عمولة ${row.shopName}`}
                        value={row.commissionPercent}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          if (!Number.isFinite(v)) return;
                          setCustomCommissionMap((prev) => ({
                            ...prev,
                            [row.merchantId]: Math.max(0, Math.min(50, v)),
                          }));
                        }}
                        className="w-16 font-mono-nums text-xs text-center px-2 py-1 bg-[#F8F9FA] border border-slate-200 rounded-md focus:outline-none focus:border-[#C86D24]"
                      />
                    </td>
                    <td className="py-3 px-3 font-mono-nums font-semibold text-[#C86D24] tabular-nums whitespace-nowrap">
                      {formatEGP(row.commissionAmount)}
                    </td>
                    <td className="py-3 px-3 font-mono-nums font-extrabold text-emerald-700 tabular-nums whitespace-nowrap">
                      {formatEGP(row.netPayout)}
                    </td>
                    <td className="py-3 px-4 text-left print:hidden">
                      <div className="inline-flex items-center gap-1.5">
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition-colors whitespace-nowrap"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>واتساب</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => handleCopySummary(row)}
                          title="نسخ ملخص الحساب"
                          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold transition-colors cursor-pointer"
                        >
                          {copiedId === row.merchantId ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                              <span>نُسخ</span>
                            </>
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
