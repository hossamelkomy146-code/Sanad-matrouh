import { useMemo, useState } from 'react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Check,
  Flame,
  Loader2,
  Minus,
  PackageCheck,
  PackageX,
  Plus,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  CarIntercityRequest,
  CraftsmanRequest,
  ErrandDelivery,
  getCategoryName,
  Order,
  Product,
  RoadsideRequest,
  WaterTankerRequest,
} from '../types';
import { formatEGP } from '../utils/pricing';

interface OwnerDailyPulseSectionProps {
  orders: Order[];
  catalogProducts: Product[];
  errandDeliveries: ErrandDelivery[];
  carIntercityRequests: CarIntercityRequest[];
  roadsideRequests: RoadsideRequest[];
  craftsmanRequests: CraftsmanRequest[];
  waterTankerRequests: WaterTankerRequest[];
  loading: boolean;
  isFinancialOwner: boolean;
  onOpenTransactions: () => void;
  onOpenServiceProfits: () => void;
}

const LOW_STOCK_THRESHOLD = 5;

function toMillis(value: unknown): number {
  if (!value) return 0;
  if (typeof value === 'number') return value;
  if (typeof value === 'object') {
    if ('toMillis' in value && typeof (value as { toMillis: unknown }).toMillis === 'function') {
      return (value as { toMillis: () => number }).toMillis();
    }
    if ('seconds' in value && typeof (value as { seconds: unknown }).seconds === 'number') {
      return (value as { seconds: number }).seconds * 1000;
    }
  }
  return 0;
}

function calcDelta(today: number, yesterday: number): {
  pct: number | null;
  direction: 'up' | 'down' | 'flat';
} {
  if (today === yesterday) return { pct: 0, direction: 'flat' };
  if (yesterday <= 0) return { pct: today > 0 ? 100 : 0, direction: today > 0 ? 'up' : 'flat' };
  const pct = Math.round(((today - yesterday) / yesterday) * 100);
  if (pct === 0) return { pct: 0, direction: 'flat' };
  return { pct: Math.abs(pct), direction: pct > 0 ? 'up' : 'down' };
}

function DeltaBadge({ today, yesterday }: { today: number; yesterday: number }) {
  const { pct, direction } = calcDelta(today, yesterday);
  if (direction === 'up') {
    return (
      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono-nums text-[10px] font-extrabold">
        <ArrowUpRight className="w-3 h-3 shrink-0" />
        +{pct}%
      </span>
    );
  }
  if (direction === 'down') {
    return (
      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200 font-mono-nums text-[10px] font-extrabold">
        <ArrowDownRight className="w-3 h-3 shrink-0" />
        -{pct}%
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600 border border-slate-200 text-[10px] font-bold">
      <Minus className="w-2.5 h-2.5 shrink-0" />
      مستقر
    </span>
  );
}

export function OwnerDailyPulseSection({
  orders,
  catalogProducts,
  errandDeliveries,
  carIntercityRequests,
  roadsideRequests,
  craftsmanRequests,
  waterTankerRequests,
  loading,
  isFinancialOwner,
  onOpenTransactions,
  onOpenServiceProfits,
}: OwnerDailyPulseSectionProps) {
  const [rankingTab, setRankingTab] = useState<'products' | 'services'>('products');
  const [stockFilter, setStockFilter] = useState<'all' | 'out' | 'low'>('all');
  const [restockingId, setRestockingId] = useState<string | null>(null);
  const [restockedIds, setRestockedIds] = useState<Record<string, boolean>>({});

  const pulse = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;
    const startOfLast7Days = startOfToday - 6 * 24 * 60 * 60 * 1000;

    let todayOrders = 0;
    let yesterdayOrders = 0;
    let todayRevenue = 0;
    let yesterdayRevenue = 0;

    const productSalesMap = new Map<
      string,
      { productId: string; name: string; category: string; units: number; revenue: number }
    >();

    for (const order of orders) {
      if (order.status === 'cancelled') continue;
      const ms = toMillis(order.createdAt);
      const total = Number(order.finalTotal) || 0;

      if (ms >= startOfToday) {
        todayOrders += 1;
        todayRevenue += total;
      } else if (ms >= startOfYesterday && ms < startOfToday) {
        yesterdayOrders += 1;
        yesterdayRevenue += total;
      }

      if (ms >= startOfLast7Days) {
        for (const item of order.items || []) {
          const key = item.productId || item.name;
          const prev = productSalesMap.get(key) ?? {
            productId: item.productId || key,
            name: item.name,
            category: item.category ? getCategoryName(item.category) : '',
            units: 0,
            revenue: 0,
          };
          const qty = Math.max(1, Number(item.quantity) || 1);
          const lineRev = (Number(item.unitFinalPrice) || 0) * qty;
          prev.units += qty;
          prev.revenue += lineRev;
          productSalesMap.set(key, prev);
        }
      }
    }

    const serviceBuckets = [
      { id: 'errands', label: 'سند وصلي طلب', list: errandDeliveries },
      { id: 'water', label: 'عربيات المياه', list: waterTankerRequests },
      { id: 'intercity', label: 'سند كار محافظات', list: carIntercityRequests },
      { id: 'roadside', label: 'إنقاذ الطريق', list: roadsideRequests },
      { id: 'craftsman', label: 'سند صنايعي', list: craftsmanRequests },
    ] as const;

    let todayServices = 0;
    let yesterdayServices = 0;
    const weeklyServicesRanking: { id: string; label: string; count: number }[] = [];

    for (const bucket of serviceBuckets) {
      let weeklyCount = 0;
      for (const item of bucket.list) {
        if ((item as { status?: string }).status === 'cancelled') continue;
        const ms = toMillis((item as { createdAt?: unknown }).createdAt);
        if (ms >= startOfToday) todayServices += 1;
        else if (ms >= startOfYesterday && ms < startOfToday) yesterdayServices += 1;
        if (ms >= startOfLast7Days) weeklyCount += 1;
      }
      weeklyServicesRanking.push({ id: bucket.id, label: bucket.label, count: weeklyCount });
    }

    weeklyServicesRanking.sort((a, b) => b.count - a.count);

    const topProducts = Array.from(productSalesMap.values())
      .sort((a, b) => b.units - a.units || b.revenue - a.revenue)
      .slice(0, 5);

    const activeProducts = catalogProducts.filter((p) => p.active !== false);
    const outOfStockProducts = activeProducts
      .filter((p) => (p.stock ?? 0) <= 0)
      .sort((a, b) => (b.soldCount ?? 0) - (a.soldCount ?? 0));
    const lowStockProducts = activeProducts
      .filter((p) => (p.stock ?? 0) > 0 && (p.stock ?? 0) <= LOW_STOCK_THRESHOLD)
      .sort((a, b) => (a.stock ?? 0) - (b.stock ?? 0) || (b.soldCount ?? 0) - (a.soldCount ?? 0));

    return {
      todayOrders,
      yesterdayOrders,
      todayRevenue,
      yesterdayRevenue,
      todayServices,
      yesterdayServices,
      topProducts,
      weeklyServicesRanking,
      outOfStockProducts,
      lowStockProducts,
      allAlertProducts: [...outOfStockProducts, ...lowStockProducts],
    };
  }, [
    orders,
    catalogProducts,
    errandDeliveries,
    carIntercityRequests,
    roadsideRequests,
    craftsmanRequests,
    waterTankerRequests,
  ]);

  const visibleStockAlerts = useMemo(() => {
    if (stockFilter === 'out') return pulse.outOfStockProducts;
    if (stockFilter === 'low') return pulse.lowStockProducts;
    return pulse.allAlertProducts;
  }, [stockFilter, pulse]);

  async function handleQuickRestock(product: Product, addQty = 10) {
    if (restockingId) return;
    setRestockingId(product.id);
    const nextStock = Math.min(100000, Math.max(0, Number(product.stock) || 0) + addQty);
    try {
      await updateDoc(doc(db, 'products', product.id), {
        stock: nextStock,
        updatedAt: serverTimestamp(),
      });
      setRestockedIds((prev) => ({ ...prev, [product.id]: true }));
      window.setTimeout(() => {
        setRestockedIds((prev) => {
          const copy = { ...prev };
          delete copy[product.id];
          return copy;
        });
      }, 1800);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `products/${product.id}`);
    } finally {
      setRestockingId(null);
    }
  }

  const maxProductUnits = Math.max(1, pulse.topProducts[0]?.units ?? 1);
  const maxServiceCount = Math.max(1, pulse.weeklyServicesRanking[0]?.count ?? 1);

  return (
    <section
      aria-label="ملخص الأداء اليومي وتنبيه نواقص المخزون"
      className="grid grid-cols-1 xl:grid-cols-3 gap-3.5"
    >
      {/* Panel 1: Today vs Yesterday Performance Pulse */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 flex flex-col justify-between">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200 text-[#C86D24] flex items-center justify-center shrink-0">
              <TrendingUp className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold text-[#13202C] truncate">
                ملخص الأداء اليومي
              </h3>
              <p className="text-[11px] text-slate-500">مقارنة اليوم بالأمس مباشرة</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenTransactions}
            className="text-[11px] font-bold text-[#C86D24] hover:underline shrink-0 cursor-pointer"
          >
            سجل الحركات
          </button>
        </div>

        <div className="space-y-2.5">
          {/* Today vs Yesterday Orders */}
          <div className="rounded-xl bg-[#F8F9FA] border border-slate-200/80 p-3 flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-semibold text-slate-500">طلبات المتجر اليوم</div>
              <div className="mt-0.5 flex items-baseline gap-2">
                <span className="font-mono-nums text-xl font-extrabold text-[#13202C]">
                  {loading ? '—' : pulse.todayOrders.toLocaleString('ar-EG')}
                </span>
                <span className="text-[11px] text-slate-500 font-mono-nums">
                  الأمس: {pulse.yesterdayOrders.toLocaleString('ar-EG')}
                </span>
              </div>
            </div>
            {!loading && <DeltaBadge today={pulse.todayOrders} yesterday={pulse.yesterdayOrders} />}
          </div>

          {/* Today vs Yesterday Revenue (Owner only) */}
          {isFinancialOwner && (
            <div className="rounded-xl bg-[#F8F9FA] border border-slate-200/80 p-3 flex items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-semibold text-slate-500">مبيعات المتجر اليوم</div>
                <div className="mt-0.5 flex items-baseline gap-2 flex-wrap">
                  <span className="font-mono-nums text-lg font-extrabold text-emerald-700">
                    {loading ? '—' : formatEGP(pulse.todayRevenue)}
                  </span>
                  <span className="text-[11px] text-slate-500 font-mono-nums">
                    الأمس: {formatEGP(pulse.yesterdayRevenue)}
                  </span>
                </div>
              </div>
              {!loading && (
                <DeltaBadge today={pulse.todayRevenue} yesterday={pulse.yesterdayRevenue} />
              )}
            </div>
          )}

          {/* Today vs Yesterday Services Requests */}
          <div className="rounded-xl bg-[#F8F9FA] border border-slate-200/80 p-3 flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-semibold text-slate-500">
                طلبات الخدمات اليوم (توصيل · مياه · إنقاذ · صنايعي)
              </div>
              <div className="mt-0.5 flex items-baseline gap-2">
                <span className="font-mono-nums text-xl font-extrabold text-[#13202C]">
                  {loading ? '—' : pulse.todayServices.toLocaleString('ar-EG')}
                </span>
                <span className="text-[11px] text-slate-500 font-mono-nums">
                  الأمس: {pulse.yesterdayServices.toLocaleString('ar-EG')}
                </span>
              </div>
            </div>
            {!loading && (
              <DeltaBadge today={pulse.todayServices} yesterday={pulse.yesterdayServices} />
            )}
          </div>
        </div>
      </div>

      {/* Panel 2: Top 5 Best-Selling Products & Services (Last 7 Days) */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 flex flex-col">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200 text-[#C86D24] flex items-center justify-center shrink-0">
              <Flame className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold text-[#13202C] truncate">
                الأكثر طلباً هذا الأسبوع
              </h3>
              <p className="text-[11px] text-slate-500">آخر 7 أيام من التشغيل الفعلي</p>
            </div>
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 bg-[#F8F9FA] p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setRankingTab('products')}
              className={`px-2 py-1 text-[11px] font-bold rounded-md transition-colors cursor-pointer ${
                rankingTab === 'products'
                  ? 'bg-[#C86D24] text-white'
                  : 'text-slate-600 hover:text-[#13202C]'
              }`}
            >
              المنتجات
            </button>
            <button
              type="button"
              onClick={() => setRankingTab('services')}
              className={`px-2 py-1 text-[11px] font-bold rounded-md transition-colors cursor-pointer ${
                rankingTab === 'services'
                  ? 'bg-[#C86D24] text-white'
                  : 'text-slate-600 hover:text-[#13202C]'
              }`}
            >
              الخدمات
            </button>
          </div>
        </div>

        {rankingTab === 'products' ? (
          pulse.topProducts.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-6 text-center text-xs text-slate-500 bg-[#F8F9FA] rounded-xl border border-dashed border-slate-200">
              <Sparkles className="w-5 h-5 text-slate-400 mb-1.5" />
              لا توجد مبيعات منتجات مسجلة خلال آخر 7 أيام بعد.
            </div>
          ) : (
            <div className="space-y-2 flex-1">
              {pulse.topProducts.map((item, idx) => {
                const widthPct = Math.max(12, Math.round((item.units / maxProductUnits) * 100));
                return (
                  <div key={item.productId} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="w-5 h-5 rounded-md bg-amber-50 border border-amber-200 text-[#9A4E12] font-mono-nums text-[10px] font-extrabold flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <span className="font-bold text-[#13202C] truncate">{item.name}</span>
                      </div>
                      <span className="font-mono-nums text-[11px] font-extrabold text-[#C86D24] whitespace-nowrap shrink-0">
                        {item.units.toLocaleString('ar-EG')} قطعة
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#C86D24] transition-all duration-300"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : (
          <div className="space-y-2 flex-1">
            {pulse.weeklyServicesRanking.map((srv, idx) => {
              const widthPct =
                srv.count === 0 ? 6 : Math.max(14, Math.round((srv.count / maxServiceCount) * 100));
              return (
                <div key={srv.id} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="w-5 h-5 rounded-md bg-slate-100 text-[#13202C] font-mono-nums text-[10px] font-extrabold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <span className="font-bold text-[#13202C] truncate">{srv.label}</span>
                    </div>
                    <span className="font-mono-nums text-[11px] font-extrabold text-[#13202C] whitespace-nowrap shrink-0">
                      {srv.count.toLocaleString('ar-EG')} طلب
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        srv.count > 0 ? 'bg-[#C86D24]' : 'bg-slate-200'
                      }`}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
            <button
              type="button"
              onClick={onOpenServiceProfits}
              className="mt-1 text-[11px] font-bold text-[#C86D24] hover:underline cursor-pointer"
            >
              عرض تقارير أرباح الخدمات ←
            </button>
          </div>
        )}
      </div>

      {/* Panel 3: Low-Stock & Out-of-Stock Alerts with Quick Restock */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 flex flex-col">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${
                pulse.allAlertProducts.length > 0
                  ? 'bg-rose-50 border-rose-200 text-rose-600'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-600'
              }`}
            >
              {pulse.allAlertProducts.length > 0 ? (
                <AlertTriangle className="w-4 h-4" />
              ) : (
                <PackageCheck className="w-4 h-4" />
              )}
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold text-[#13202C] truncate">
                تنبيه نواقص المخزون
              </h3>
              <p className="text-[11px] text-slate-500">
                {pulse.allAlertProducts.length > 0
                  ? `${pulse.outOfStockProducts.length} نفد · ${pulse.lowStockProducts.length} أوشك على النفاد`
                  : 'جميع المنتجات النشطة بمخزون آمن'}
              </p>
            </div>
          </div>

          {pulse.allAlertProducts.length > 0 && (
            <div className="inline-flex rounded-lg border border-slate-200 bg-[#F8F9FA] p-0.5 shrink-0">
              {(
                [
                  { id: 'all', label: `الكل (${pulse.allAlertProducts.length})` },
                  { id: 'out', label: `نفد (${pulse.outOfStockProducts.length})` },
                  { id: 'low', label: `قليل (${pulse.lowStockProducts.length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStockFilter(tab.id)}
                  className={`px-1.5 py-1 text-[10px] font-bold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    stockFilter === tab.id
                      ? 'bg-[#13202C] text-white'
                      : 'text-slate-600 hover:text-[#13202C]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {visibleStockAlerts.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center py-6 text-center text-xs text-emerald-700 bg-emerald-50/50 rounded-xl border border-emerald-200/70">
            <PackageCheck className="w-6 h-6 text-emerald-600 mb-1.5" />
            <span className="font-bold">المخزون ممتاز ولا توجد نواقص حالياً</span>
          </div>
        ) : (
          <div className="space-y-2 max-h-56 overflow-y-auto pe-0.5">
            {visibleStockAlerts.slice(0, 12).map((product) => {
              const isOut = (product.stock ?? 0) <= 0;
              const isBusy = restockingId === product.id;
              const isDone = Boolean(restockedIds[product.id]);
              return (
                <div
                  key={product.id}
                  className="flex items-center justify-between gap-2 p-2 rounded-xl border border-slate-200/80 bg-[#F8F9FA]"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-9 h-9 rounded-lg overflow-hidden bg-white border border-slate-200 shrink-0">
                      {product.imageUrl ? (
                        <img
                          src={product.imageUrl}
                          alt={product.name}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-400">
                          <PackageX className="w-4 h-4" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#13202C] truncate">
                        {product.name}
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span
                          className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-extrabold font-mono-nums ${
                            isOut
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-amber-100 text-[#9A4E12]'
                          }`}
                        >
                          {isOut ? 'نفد (0)' : `متبقي ${product.stock}`}
                        </span>
                        <span className="text-[10px] text-slate-500 truncate">
                          {getCategoryName(product.category)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleQuickRestock(product, 10)}
                    title="تزويد المخزون بـ 10 قطع فوراً"
                    className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 ${
                      isDone
                        ? 'bg-emerald-600 text-white'
                        : 'bg-[#C86D24] text-white hover:bg-[#AE5D1D]'
                    }`}
                  >
                    {isBusy ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : isDone ? (
                      <Check className="w-3 h-3" />
                    ) : (
                      <Plus className="w-3 h-3" />
                    )}
                    <span>{isDone ? 'تم التزويد' : '+10 مخزون'}</span>
                  </button>
                </div>
              );
            })}
            {visibleStockAlerts.length > 12 && (
              <p className="text-[11px] text-center text-slate-500 pt-1">
                وهناك {visibleStockAlerts.length - 12} صنف آخر منخفض المخزون
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
