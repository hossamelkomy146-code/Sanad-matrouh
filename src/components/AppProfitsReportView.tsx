import { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { SimpleBarChart } from './SimpleBarChart';
import {
  ArrowRight,
  Award,
  Bike,
  Calendar,
  CheckCircle2,
  Coins,
  Compass,
  Download,
  Layers,
  PackageCheck,
  Percent,
  Printer,
  Search,
  ShieldCheck,
  Store,
  TrendingUp,
  Truck,
  Wrench,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  CAR_INTERCITY_STATUS_META,
  CarIntercityRequest,
  CarSaleListing,
  CRAFTSMAN_APP_FEE_PERCENT,
  CRAFTSMAN_STATUS_META,
  CRAFTSMAN_TRADE_META,
  CraftsmanRequest,
  ERRAND_APP_SERVICE_FEE_PERCENT,
  ERRAND_STATUS_META,
  ErrandDelivery,
  getCategoryName,
  getMonthKeyFromDate,
  INTERCITY_APP_FEE_PERCENT,
  Merchant,
  Order,
  OrderItem,
  Product,
  ROADSIDE_APP_FEE_PERCENT,
  ROADSIDE_SERVICE_META,
  ROADSIDE_STATUS_META,
  RoadsideRequest,
  WaterTankerRequest,
} from '../types';
import { downloadArabicCsv, getOrderCreatedDate } from '../utils/exportUtils';
import {
  calculateMerchantAppProfit,
  formatEGP,
  MERCHANT_APP_PROFIT_PERCENT,
} from '../utils/pricing';

interface AppProfitsReportViewProps {
  onBackToOwner: () => void;
}

interface MonthlyProfitRow {
  monthKey: string;
  monthLabel: string;
  shortLabel: string;
  ordersCount: number;
  unitsSold: number;
  merchantOriginalSales: number;
  appProfitTotal: number;
  deliveredProfit: number;
  inProgressProfit: number;
}

interface MerchantMonthlyProfitRow {
  merchantId: string;
  shopName: string;
  ownerName: string;
  confirmedProductsCount: number;
  pendingProductsCount: number;
  ordersCount: number;
  unitsSold: number;
  merchantOriginalSales: number;
  appProfitTotal: number;
  deliveredProfit: number;
}

interface ProductMonthlyProfitRow {
  productId: string;
  productName: string;
  merchantId: string;
  merchantShopName: string;
  categoryName: string;
  unitLabel: string;
  merchantOriginalPrice: number;
  appProfitPercent: number;
  unitAppProfit: number;
  markedUpBasePrice: number;
  supervisorPriceConfirmed: boolean;
  unitsSoldInPeriod: number;
  profitInPeriod: number;
  merchantSalesInPeriod: number;
}

function formatMonthKeyArabic(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) {
    return monthKey;
  }
  const d = new Date(year, month - 1, 1);
  return d.toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' });
}

function formatMonthKeyShort(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) {
    return monthKey;
  }
  const d = new Date(year, month - 1, 1);
  return d.toLocaleDateString('ar-EG', { month: 'short', year: '2-digit' });
}

/**
 * Resolves the hidden 5% application profit & original merchant price for any order line item.
 * Prefers immutable snapshot fields stored on the OrderItem at purchase time, with safe fallback
 * to the live confirmed product catalog for historical orders.
 */
function resolveOrderItemAppProfit(
  item: OrderItem,
  productLookup: Map<string, Product>
): {
  isMerchantItem: boolean;
  merchantId: string | null;
  merchantShopName: string;
  merchantOriginalLineTotal: number;
  appProfitLineTotal: number;
} {
  const liveProd = productLookup.get(item.productId);
  const merchantId = item.merchantId || liveProd?.merchantId || null;
  if (!merchantId) {
    return {
      isMerchantItem: false,
      merchantId: null,
      merchantShopName: '',
      merchantOriginalLineTotal: 0,
      appProfitLineTotal: 0,
    };
  }

  const merchantShopName =
    item.merchantShopName || liveProd?.merchantShopName || 'تاجر شريك';
  const qty = Math.max(1, item.quantity || 1);

  // Case 1: Exact immutable snapshot stored on the OrderItem at order creation
  if (typeof item.appProfitLineTotal === 'number' && item.appProfitLineTotal > 0) {
    const origUnit =
      typeof item.merchantOriginalPrice === 'number' && item.merchantOriginalPrice > 0
        ? item.merchantOriginalPrice
        : Math.max(0, item.basePrice - (item.appProfitUnitAmount ?? item.appProfitLineTotal / qty));
    return {
      isMerchantItem: true,
      merchantId,
      merchantShopName,
      merchantOriginalLineTotal: Math.round(origUnit * qty * 100) / 100,
      appProfitLineTotal: Math.round(item.appProfitLineTotal * 100) / 100,
    };
  }

  // Case 2: Live product is confirmed with 5% app profit markup
  if (liveProd && liveProd.supervisorPriceConfirmed) {
    const origUnit =
      typeof liveProd.merchantOriginalPrice === 'number' && liveProd.merchantOriginalPrice > 0
        ? liveProd.merchantOriginalPrice
        : Math.round((liveProd.basePrice / 1.05) * 100) / 100;
    const unitProfit =
      typeof liveProd.appProfitAmount === 'number' && liveProd.appProfitAmount > 0
        ? liveProd.appProfitAmount
        : Math.round(origUnit * (MERCHANT_APP_PROFIT_PERCENT / 100) * 100) / 100;
    return {
      isMerchantItem: true,
      merchantId,
      merchantShopName,
      merchantOriginalLineTotal: Math.round(origUnit * qty * 100) / 100,
      appProfitLineTotal: Math.round(unitProfit * qty * 100) / 100,
    };
  }

  // Case 3: Merchant item not yet confirmed (0 app profit)
  const origUnit =
    typeof item.merchantOriginalPrice === 'number' && item.merchantOriginalPrice > 0
      ? item.merchantOriginalPrice
      : item.basePrice;
  return {
    isMerchantItem: true,
    merchantId,
    merchantShopName,
    merchantOriginalLineTotal: Math.round(origUnit * qty * 100) / 100,
    appProfitLineTotal: 0,
  };
}

export function AppProfitsReportView({ onBackToOwner }: AppProfitsReportViewProps) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [merchants, setMerchants] = useState<Merchant[]>([]);
  const [errandDeliveries, setErrandDeliveries] = useState<ErrandDelivery[]>([]);
  const [carIntercityRequests, setCarIntercityRequests] = useState<CarIntercityRequest[]>([]);
  const [roadsideRequests, setRoadsideRequests] = useState<RoadsideRequest[]>([]);
  const [craftsmanRequests, setCraftsmanRequests] = useState<CraftsmanRequest[]>([]);
  const [waterTankerRequests, setWaterTankerRequests] = useState<WaterTankerRequest[]>([]);
  const [carSaleListings, setCarSaleListings] = useState<CarSaleListing[]>([]);
  const [loading, setLoading] = useState(true);

  const currentMonthKey = useMemo(() => getMonthKeyFromDate(new Date()), []);
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthKey);
  const [statusScope, setStatusScope] = useState<'active' | 'delivered'>('active');
  const [merchantFilter, setMerchantFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    let ordersDone = false;
    let productsDone = false;
    const finishCheck = () => {
      if (ordersDone && productsDone) setLoading(false);
    };

    const unsubOrders = onSnapshot(
      collection(db, 'orders'),
      (snap) => {
        const list: Order[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setOrders(list);
        ordersDone = true;
        finishCheck();
      },
      (err) => {
        ordersDone = true;
        finishCheck();
        handleFirestoreError(err, OperationType.LIST, 'orders');
      }
    );

    const unsubProducts = onSnapshot(
      collection(db, 'products'),
      (snap) => {
        const list: Product[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Product, 'id'>),
        }));
        setProducts(list);
        productsDone = true;
        finishCheck();
      },
      (err) => {
        productsDone = true;
        finishCheck();
        handleFirestoreError(err, OperationType.LIST, 'products');
      }
    );

    const unsubMerchants = onSnapshot(
      collection(db, 'merchants'),
      (snap) => {
        const list: Merchant[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Merchant, 'id'>),
        }));
        setMerchants(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'merchants')
    );

    const unsubErrands = onSnapshot(
      collection(db, 'errandDeliveries'),
      (snap) => {
        const list: ErrandDelivery[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ErrandDelivery, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setErrandDeliveries(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'errandDeliveries')
    );

    const unsubIntercity = onSnapshot(
      collection(db, 'carIntercityRequests'),
      (snap) => {
        const list: CarIntercityRequest[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CarIntercityRequest, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setCarIntercityRequests(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'carIntercityRequests')
    );

    const unsubRoadside = onSnapshot(
      collection(db, 'roadsideRequests'),
      (snap) => {
        const list: RoadsideRequest[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<RoadsideRequest, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setRoadsideRequests(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'roadsideRequests')
    );

    const unsubCraftsman = onSnapshot(
      collection(db, 'craftsmanRequests'),
      (snap) => {
        const list: CraftsmanRequest[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CraftsmanRequest, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setCraftsmanRequests(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'craftsmanRequests')
    );

    const unsubWaterTankers = onSnapshot(
      collection(db, 'waterTankerRequests'),
      (snap) => {
        const list: WaterTankerRequest[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<WaterTankerRequest, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setWaterTankerRequests(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'waterTankerRequests')
    );

    const unsubCarSales = onSnapshot(
      collection(db, 'carSaleListings'),
      (snap) => {
        const list: CarSaleListing[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CarSaleListing, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setCarSaleListings(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'carSaleListings')
    );

    return () => {
      unsubOrders();
      unsubProducts();
      unsubMerchants();
      unsubErrands();
      unsubIntercity();
      unsubRoadside();
      unsubCraftsman();
      unsubWaterTankers();
      unsubCarSales();
    };
  }, []);

  const errandFeeSummary = useMemo(() => {
    const filtered = errandDeliveries.filter((e) => {
      if (e.status === 'cancelled') return false;
      if (statusScope === 'delivered' && e.status !== 'delivered') return false;
      if (selectedMonth !== 'all') {
        const created =
          e.createdAt && typeof (e.createdAt as { toDate?: () => Date }).toDate === 'function'
            ? (e.createdAt as { toDate: () => Date }).toDate()
            : new Date();
        if (getMonthKeyFromDate(created) !== selectedMonth) return false;
      }
      return true;
    });
    const deliveredOnly = filtered.filter((e) => e.status === 'delivered');
    const sum = (arr: ErrandDelivery[], key: 'deliveryFeeBase' | 'appServiceFeeAmount' | 'finalCustomerFee') =>
      Math.round(arr.reduce((acc, item) => acc + (Number(item[key]) || 0), 0) * 100) / 100;

    return {
      rows: filtered,
      count: filtered.length,
      deliveredCount: deliveredOnly.length,
      baseTotal: sum(filtered, 'deliveryFeeBase'),
      appFeeTotal: sum(filtered, 'appServiceFeeAmount'),
      deliveredAppFee: sum(deliveredOnly, 'appServiceFeeAmount'),
      customerTotal: sum(filtered, 'finalCustomerFee'),
    };
  }, [errandDeliveries, selectedMonth, statusScope]);

  const intercityFeeSummary = useMemo(() => {
    const filtered = carIntercityRequests.filter((r) => {
      if (r.status === 'cancelled' || r.customerTotalEgp <= 0) return false;
      if (statusScope === 'delivered' && r.status !== 'completed') return false;
      if (selectedMonth !== 'all') {
        const created =
          r.createdAt && typeof (r.createdAt as { toDate?: () => Date }).toDate === 'function'
            ? (r.createdAt as { toDate: () => Date }).toDate()
            : new Date();
        if (getMonthKeyFromDate(created) !== selectedMonth) return false;
      }
      return true;
    });
    const completedOnly = filtered.filter((r) => r.status === 'completed');
    const sum = (arr: CarIntercityRequest[], key: 'driverNetPriceEgp' | 'appFeeAmountEgp' | 'customerTotalEgp') =>
      Math.round(arr.reduce((acc, item) => acc + (Number(item[key]) || 0), 0) * 100) / 100;

    return {
      rows: filtered,
      count: filtered.length,
      completedCount: completedOnly.length,
      driverNetTotal: sum(filtered, 'driverNetPriceEgp'),
      appFeeTotal: sum(filtered, 'appFeeAmountEgp'),
      completedAppFee: sum(completedOnly, 'appFeeAmountEgp'),
      customerTotal: sum(filtered, 'customerTotalEgp'),
    };
  }, [carIntercityRequests, selectedMonth, statusScope]);

  const roadsideFeeSummary = useMemo(() => {
    const filtered = roadsideRequests.filter((r) => {
      if (r.status === 'cancelled' || r.customerTotalEgp <= 0) return false;
      if (statusScope === 'delivered' && r.status !== 'completed') return false;
      if (selectedMonth !== 'all') {
        const created =
          r.createdAt && typeof (r.createdAt as { toDate?: () => Date }).toDate === 'function'
            ? (r.createdAt as { toDate: () => Date }).toDate()
            : new Date();
        if (getMonthKeyFromDate(created) !== selectedMonth) return false;
      }
      return true;
    });
    const completedOnly = filtered.filter((r) => r.status === 'completed');
    const sum = (
      arr: RoadsideRequest[],
      key: 'providerNetPriceEgp' | 'appFeeAmountEgp' | 'customerTotalEgp'
    ) => Math.round(arr.reduce((acc, item) => acc + (Number(item[key]) || 0), 0) * 100) / 100;

    return {
      rows: filtered,
      count: filtered.length,
      completedCount: completedOnly.length,
      providerNetTotal: sum(filtered, 'providerNetPriceEgp'),
      appFeeTotal: sum(filtered, 'appFeeAmountEgp'),
      completedAppFee: sum(completedOnly, 'appFeeAmountEgp'),
      customerTotal: sum(filtered, 'customerTotalEgp'),
    };
  }, [roadsideRequests, selectedMonth, statusScope]);

  const craftsmanFeeSummary = useMemo(() => {
    const filtered = craftsmanRequests.filter((r) => {
      if (r.status === 'cancelled' || r.customerTotalEgp <= 0) return false;
      if (statusScope === 'delivered' && r.status !== 'completed') return false;
      if (selectedMonth !== 'all') {
        const created =
          r.createdAt && typeof (r.createdAt as { toDate?: () => Date }).toDate === 'function'
            ? (r.createdAt as { toDate: () => Date }).toDate()
            : new Date();
        if (getMonthKeyFromDate(created) !== selectedMonth) return false;
      }
      return true;
    });
    const completedOnly = filtered.filter((r) => r.status === 'completed');
    const sum = (
      arr: CraftsmanRequest[],
      key: 'craftsmanNetPriceEgp' | 'appFeeAmountEgp' | 'customerTotalEgp'
    ) => Math.round(arr.reduce((acc, item) => acc + (Number(item[key]) || 0), 0) * 100) / 100;

    return {
      rows: filtered,
      count: filtered.length,
      completedCount: completedOnly.length,
      craftsmanNetTotal: sum(filtered, 'craftsmanNetPriceEgp'),
      appFeeTotal: sum(filtered, 'appFeeAmountEgp'),
      completedAppFee: sum(completedOnly, 'appFeeAmountEgp'),
      customerTotal: sum(filtered, 'customerTotalEgp'),
    };
  }, [craftsmanRequests, selectedMonth, statusScope]);

  const waterTankerFeeSummary = useMemo(() => {
    const filtered = waterTankerRequests.filter((r) => {
      if (r.status === 'cancelled' || Number(r.finalPriceEgp) <= 0) return false;
      if (statusScope === 'delivered' && r.status !== 'completed') return false;
      if (
        statusScope === 'active' &&
        !['driver_accepted', 'on_the_way', 'completed'].includes(r.status)
      ) {
        return false;
      }
      if (selectedMonth !== 'all') {
        const created =
          r.createdAt && typeof (r.createdAt as { toDate?: () => Date }).toDate === 'function'
            ? (r.createdAt as { toDate: () => Date }).toDate()
            : new Date();
        if (getMonthKeyFromDate(created) !== selectedMonth) return false;
      }
      return true;
    });
    const completedOnly = filtered.filter((r) => r.status === 'completed');
    const sum = (arr: WaterTankerRequest[], key: 'appFeeEgp') =>
      Math.round(arr.reduce((acc, item) => acc + (Number(item[key]) || 0), 0) * 100) / 100;

    return {
      rows: filtered,
      count: filtered.length,
      completedCount: completedOnly.length,
      appFeeTotal: sum(filtered, 'appFeeEgp'),
      completedAppFee: sum(completedOnly, 'appFeeEgp'),
    };
  }, [waterTankerRequests, selectedMonth, statusScope]);

  const carSalesFeeSummary = useMemo(() => {
    const filtered = carSaleListings.filter((c) => {
      if (statusScope === 'delivered' && c.status !== 'sold') return false;
      if (statusScope === 'active' && c.status !== 'sold') return false;
      if (selectedMonth !== 'all') {
        const refTs = c.updatedAt || c.createdAt;
        const dt =
          refTs && typeof (refTs as { toDate?: () => Date }).toDate === 'function'
            ? (refTs as { toDate: () => Date }).toDate()
            : new Date();
        if (getMonthKeyFromDate(dt) !== selectedMonth) return false;
      }
      return true;
    });
    const sum = (arr: CarSaleListing[]) =>
      Math.round(arr.reduce((acc, item) => acc + (Number(item.commissionEgp) || 0), 0) * 100) /
      100;

    return {
      rows: filtered,
      count: filtered.length,
      appFeeTotal: sum(filtered),
      completedAppFee: sum(filtered),
    };
  }, [carSaleListings, selectedMonth, statusScope]);

  const productLookup = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of products) map.set(p.id, p);
    return map;
  }, [products]);

  const merchantLookup = useMemo(() => {
    const map = new Map<string, Merchant>();
    for (const m of merchants) map.set(m.id, m);
    return map;
  }, [merchants]);

  const merchantProducts = useMemo(
    () => products.filter((p) => Boolean(p.merchantId)),
    [products]
  );

  const confirmedMerchantProducts = useMemo(
    () => merchantProducts.filter((p) => p.supervisorPriceConfirmed === true),
    [merchantProducts]
  );

  // Build complete month-by-month ledger
  const monthlyLedger = useMemo<MonthlyProfitRow[]>(() => {
    const monthMap = new Map<
      string,
      {
        orderIds: Set<string>;
        unitsSold: number;
        merchantOriginalSales: number;
        appProfitTotal: number;
        deliveredProfit: number;
        inProgressProfit: number;
      }
    >();

    // Always include current month even if zero orders yet
    monthMap.set(currentMonthKey, {
      orderIds: new Set<string>(),
      unitsSold: 0,
      merchantOriginalSales: 0,
      appProfitTotal: 0,
      deliveredProfit: 0,
      inProgressProfit: 0,
    });

    for (const order of orders) {
      if (order.status === 'cancelled') continue;
      if (statusScope === 'delivered' && order.status !== 'delivered') continue;

      const created = getOrderCreatedDate(order);
      const mKey = getMonthKeyFromDate(created);

      let entry = monthMap.get(mKey);
      if (!entry) {
        entry = {
          orderIds: new Set<string>(),
          unitsSold: 0,
          merchantOriginalSales: 0,
          appProfitTotal: 0,
          deliveredProfit: 0,
          inProgressProfit: 0,
        };
        monthMap.set(mKey, entry);
      }

      let orderHasMerchant = false;
      for (const item of order.items || []) {
        const resolved = resolveOrderItemAppProfit(item, productLookup);
        if (!resolved.isMerchantItem) continue;
        orderHasMerchant = true;
        entry.unitsSold += item.quantity || 1;
        entry.merchantOriginalSales =
          Math.round((entry.merchantOriginalSales + resolved.merchantOriginalLineTotal) * 100) /
          100;
        entry.appProfitTotal =
          Math.round((entry.appProfitTotal + resolved.appProfitLineTotal) * 100) / 100;
        if (order.status === 'delivered') {
          entry.deliveredProfit =
            Math.round((entry.deliveredProfit + resolved.appProfitLineTotal) * 100) / 100;
        } else {
          entry.inProgressProfit =
            Math.round((entry.inProgressProfit + resolved.appProfitLineTotal) * 100) / 100;
        }
      }

      if (orderHasMerchant) {
        entry.orderIds.add(order.id);
      }
    }

    return Array.from(monthMap.entries())
      .map(([monthKey, val]) => ({
        monthKey,
        monthLabel: formatMonthKeyArabic(monthKey),
        shortLabel: formatMonthKeyShort(monthKey),
        ordersCount: val.orderIds.size,
        unitsSold: val.unitsSold,
        merchantOriginalSales: val.merchantOriginalSales,
        appProfitTotal: val.appProfitTotal,
        deliveredProfit: val.deliveredProfit,
        inProgressProfit: val.inProgressProfit,
      }))
      .sort((a, b) => b.monthKey.localeCompare(a.monthKey));
  }, [orders, productLookup, statusScope, currentMonthKey]);

  // Chart data ordered chronologically (oldest -> newest)
  const chartData = useMemo(
    () => [...monthlyLedger].reverse().slice(-12),
    [monthlyLedger]
  );

  // Cumulative totals across all months
  const allTimeTotals = useMemo(() => {
    return monthlyLedger.reduce(
      (acc, m) => ({
        appProfitTotal: Math.round((acc.appProfitTotal + m.appProfitTotal) * 100) / 100,
        deliveredProfit: Math.round((acc.deliveredProfit + m.deliveredProfit) * 100) / 100,
        merchantOriginalSales:
          Math.round((acc.merchantOriginalSales + m.merchantOriginalSales) * 100) / 100,
        unitsSold: acc.unitsSold + m.unitsSold,
        ordersCount: acc.ordersCount + m.ordersCount,
      }),
      {
        appProfitTotal: 0,
        deliveredProfit: 0,
        merchantOriginalSales: 0,
        unitsSold: 0,
        ordersCount: 0,
      }
    );
  }, [monthlyLedger]);

  // Selected month summary
  const selectedPeriodSummary = useMemo(() => {
    if (selectedMonth === 'all') {
      return {
        label: 'جميع الشهور',
        appProfitTotal: allTimeTotals.appProfitTotal,
        deliveredProfit: allTimeTotals.deliveredProfit,
        inProgressProfit: Math.max(
          0,
          Math.round((allTimeTotals.appProfitTotal - allTimeTotals.deliveredProfit) * 100) / 100
        ),
        merchantOriginalSales: allTimeTotals.merchantOriginalSales,
        unitsSold: allTimeTotals.unitsSold,
        ordersCount: allTimeTotals.ordersCount,
      };
    }
    const found = monthlyLedger.find((m) => m.monthKey === selectedMonth);
    return {
      label: found?.monthLabel ?? formatMonthKeyArabic(selectedMonth),
      appProfitTotal: found?.appProfitTotal ?? 0,
      deliveredProfit: found?.deliveredProfit ?? 0,
      inProgressProfit: found?.inProgressProfit ?? 0,
      merchantOriginalSales: found?.merchantOriginalSales ?? 0,
      unitsSold: found?.unitsSold ?? 0,
      ordersCount: found?.ordersCount ?? 0,
    };
  }, [selectedMonth, monthlyLedger, allTimeTotals]);

  // Per-merchant breakdown for selected month
  const merchantBreakdownRows = useMemo<MerchantMonthlyProfitRow[]>(() => {
    const map = new Map<
      string,
      {
        merchantId: string;
        shopName: string;
        ownerName: string;
        confirmedProductsCount: number;
        pendingProductsCount: number;
        orderIds: Set<string>;
        unitsSold: number;
        merchantOriginalSales: number;
        appProfitTotal: number;
        deliveredProfit: number;
      }
    >();

    for (const p of merchantProducts) {
      if (!p.merchantId) continue;
      const mDoc = merchantLookup.get(p.merchantId);
      let entry = map.get(p.merchantId);
      if (!entry) {
        entry = {
          merchantId: p.merchantId,
          shopName: mDoc?.shopName || p.merchantShopName || 'تاجر شريك',
          ownerName: mDoc?.ownerName || '—',
          confirmedProductsCount: 0,
          pendingProductsCount: 0,
          orderIds: new Set<string>(),
          unitsSold: 0,
          merchantOriginalSales: 0,
          appProfitTotal: 0,
          deliveredProfit: 0,
        };
        map.set(p.merchantId, entry);
      }
      if (p.supervisorPriceConfirmed) {
        entry.confirmedProductsCount += 1;
      } else {
        entry.pendingProductsCount += 1;
      }
    }

    for (const order of orders) {
      if (order.status === 'cancelled') continue;
      if (statusScope === 'delivered' && order.status !== 'delivered') continue;
      const mKey = getMonthKeyFromDate(getOrderCreatedDate(order));
      if (selectedMonth !== 'all' && mKey !== selectedMonth) continue;

      for (const item of order.items || []) {
        const resolved = resolveOrderItemAppProfit(item, productLookup);
        if (!resolved.isMerchantItem || !resolved.merchantId) continue;
        const mDoc = merchantLookup.get(resolved.merchantId);
        let entry = map.get(resolved.merchantId);
        if (!entry) {
          entry = {
            merchantId: resolved.merchantId,
            shopName: mDoc?.shopName || resolved.merchantShopName,
            ownerName: mDoc?.ownerName || '—',
            confirmedProductsCount: 0,
            pendingProductsCount: 0,
            orderIds: new Set<string>(),
            unitsSold: 0,
            merchantOriginalSales: 0,
            appProfitTotal: 0,
            deliveredProfit: 0,
          };
          map.set(resolved.merchantId, entry);
        }
        entry.orderIds.add(order.id);
        entry.unitsSold += item.quantity || 1;
        entry.merchantOriginalSales =
          Math.round((entry.merchantOriginalSales + resolved.merchantOriginalLineTotal) * 100) /
          100;
        entry.appProfitTotal =
          Math.round((entry.appProfitTotal + resolved.appProfitLineTotal) * 100) / 100;
        if (order.status === 'delivered') {
          entry.deliveredProfit =
            Math.round((entry.deliveredProfit + resolved.appProfitLineTotal) * 100) / 100;
        }
      }
    }

    return Array.from(map.values())
      .map((r) => ({
        merchantId: r.merchantId,
        shopName: r.shopName,
        ownerName: r.ownerName,
        confirmedProductsCount: r.confirmedProductsCount,
        pendingProductsCount: r.pendingProductsCount,
        ordersCount: r.orderIds.size,
        unitsSold: r.unitsSold,
        merchantOriginalSales: r.merchantOriginalSales,
        appProfitTotal: r.appProfitTotal,
        deliveredProfit: r.deliveredProfit,
      }))
      .sort((a, b) => b.appProfitTotal - a.appProfitTotal || b.confirmedProductsCount - a.confirmedProductsCount);
  }, [merchantProducts, merchantLookup, orders, productLookup, selectedMonth, statusScope]);

  // Product-level 5% profit table for selected month
  const productRows = useMemo<ProductMonthlyProfitRow[]>(() => {
    const salesByProduct = new Map<
      string,
      { units: number; profit: number; merchantSales: number }
    >();

    for (const order of orders) {
      if (order.status === 'cancelled') continue;
      if (statusScope === 'delivered' && order.status !== 'delivered') continue;
      const mKey = getMonthKeyFromDate(getOrderCreatedDate(order));
      if (selectedMonth !== 'all' && mKey !== selectedMonth) continue;

      for (const item of order.items || []) {
        const resolved = resolveOrderItemAppProfit(item, productLookup);
        if (!resolved.isMerchantItem) continue;
        const prev = salesByProduct.get(item.productId) ?? {
          units: 0,
          profit: 0,
          merchantSales: 0,
        };
        prev.units += item.quantity || 1;
        prev.profit = Math.round((prev.profit + resolved.appProfitLineTotal) * 100) / 100;
        prev.merchantSales =
          Math.round((prev.merchantSales + resolved.merchantOriginalLineTotal) * 100) / 100;
        salesByProduct.set(item.productId, prev);
      }
    }

    const q = searchQuery.trim().toLowerCase();
    return merchantProducts
      .filter((p) => {
        if (merchantFilter !== 'all' && p.merchantId !== merchantFilter) return false;
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          (p.merchantShopName || '').toLowerCase().includes(q) ||
          getCategoryName(p.category).toLowerCase().includes(q)
        );
      })
      .map((p) => {
        const isConfirmed = p.supervisorPriceConfirmed === true;
        const origPrice =
          typeof p.merchantOriginalPrice === 'number' && p.merchantOriginalPrice > 0
            ? p.merchantOriginalPrice
            : isConfirmed
            ? Math.round((p.basePrice / 1.05) * 100) / 100
            : p.basePrice;
        const calc = calculateMerchantAppProfit(
          origPrice,
          p.appProfitPercent ?? MERCHANT_APP_PROFIT_PERCENT
        );
        const unitProfit = isConfirmed
          ? typeof p.appProfitAmount === 'number'
            ? p.appProfitAmount
            : calc.appProfitAmount
          : 0;
        const periodStats = salesByProduct.get(p.id) ?? {
          units: 0,
          profit: 0,
          merchantSales: 0,
        };

        return {
          productId: p.id,
          productName: p.name,
          merchantId: p.merchantId || '',
          merchantShopName: p.merchantShopName || 'تاجر شريك',
          categoryName: getCategoryName(p.category),
          unitLabel: p.unitLabel || 'قطعة',
          merchantOriginalPrice: origPrice,
          appProfitPercent: isConfirmed ? p.appProfitPercent ?? MERCHANT_APP_PROFIT_PERCENT : 0,
          unitAppProfit: unitProfit,
          markedUpBasePrice: p.basePrice,
          supervisorPriceConfirmed: isConfirmed,
          unitsSoldInPeriod: periodStats.units,
          profitInPeriod: periodStats.profit,
          merchantSalesInPeriod: periodStats.merchantSales,
        };
      })
      .sort(
        (a, b) =>
          b.profitInPeriod - a.profitInPeriod ||
          Number(b.supervisorPriceConfirmed) - Number(a.supervisorPriceConfirmed) ||
          b.unitAppProfit - a.unitAppProfit
      );
  }, [merchantProducts, orders, productLookup, selectedMonth, statusScope, merchantFilter, searchQuery]);

  function handleExportMonthlyCsv() {
    const headers = [
      'الشهر',
      'كود الشهر',
      'عدد طلبات منتجات التجار',
      'عدد الوحدات المباعة',
      'إجمالي مبيعات التجار (السعر الأصلي ج.م)',
      'أرباح التطبيق 5% — الإجمالي (ج.م)',
      'أرباح 5% من الطلبات المُسلّمة (ج.م)',
      'أرباح 5% قيد التوصيل (ج.م)',
    ];
    const rows = monthlyLedger.map((m) => [
      m.monthLabel,
      m.monthKey,
      m.ordersCount,
      m.unitsSold,
      m.merchantOriginalSales,
      m.appProfitTotal,
      m.deliveredProfit,
      m.inProgressProfit,
    ]);
    rows.push([
      'الإجمالي التراكمي',
      'ALL',
      allTimeTotals.ordersCount,
      allTimeTotals.unitsSold,
      allTimeTotals.merchantOriginalSales,
      allTimeTotals.appProfitTotal,
      allTimeTotals.deliveredProfit,
      Math.max(
        0,
        Math.round((allTimeTotals.appProfitTotal - allTimeTotals.deliveredProfit) * 100) / 100
      ),
    ]);
    const today = new Date().toISOString().slice(0, 10);
    downloadArabicCsv(`sanad-app-5percent-profits-monthly-${today}.csv`, headers, rows);
  }

  function handleExportProductsCsv() {
    const headers = [
      'الفترة',
      'المنتج',
      'التاجر / المحل',
      'القسم',
      'حالة تأكيد المشرف',
      'سعر التاجر الأصلي (ج.م)',
      'نسبة ربح التطبيق (%)',
      'ربح التطبيق 5% للوحدة (ج.م)',
      'السعر الداخلي بعد +5% (ج.م)',
      'الوحدات المباعة في الفترة',
      'إجمالي أرباح الـ 5% في الفترة (ج.م)',
    ];
    const rows = productRows.map((p) => [
      selectedPeriodSummary.label,
      p.productName,
      p.merchantShopName,
      p.categoryName,
      p.supervisorPriceConfirmed ? 'مؤكد (+5%)' : 'بانتظار التأكيد',
      p.merchantOriginalPrice,
      p.appProfitPercent,
      p.unitAppProfit,
      p.markedUpBasePrice,
      p.unitsSoldInPeriod,
      p.profitInPeriod,
    ]);
    downloadArabicCsv(
      `sanad-app-5percent-products-${selectedMonth}.csv`,
      headers,
      rows
    );
  }

  const pendingConfirmationCount = merchantProducts.length - confirmedMerchantProducts.length;

  // Unified Multi-Service App Profits Summary (Store 5% + Errands 10% + Intercity 10% + Roadside 10% + Craftsman 10%)
  const unifiedProfits = useMemo(() => {
    const services = [
      {
        id: 'store_merchants',
        name: 'منتجات التجار (5%)',
        shortName: 'المتجر 5%',
        rateLabel: '5%',
        profit: selectedPeriodSummary.appProfitTotal,
        completedProfit: selectedPeriodSummary.deliveredProfit,
        count: selectedPeriodSummary.ordersCount,
        countLabel: 'طلب',
        color: '#059669',
        bgBadge: 'bg-emerald-50 border-emerald-200 text-emerald-800',
      },
      {
        id: 'errands',
        name: 'سند وصلي طلب (10%)',
        shortName: 'وصلي طلب',
        rateLabel: '10%',
        profit: errandFeeSummary.appFeeTotal,
        completedProfit: errandFeeSummary.deliveredAppFee,
        count: errandFeeSummary.count,
        countLabel: 'طلب',
        color: '#C86D24',
        bgBadge: 'bg-amber-50 border-amber-200 text-amber-900',
      },
      {
        id: 'car_intercity',
        name: 'سند كار محافظات (10%)',
        shortName: 'كار محافظات',
        rateLabel: '10%',
        profit: intercityFeeSummary.appFeeTotal,
        completedProfit: intercityFeeSummary.completedAppFee,
        count: intercityFeeSummary.count,
        countLabel: 'رحلة',
        color: '#0284C7',
        bgBadge: 'bg-sky-50 border-sky-200 text-sky-900',
      },
      {
        id: 'roadside',
        name: 'سند إنقاذ طريق (10%)',
        shortName: 'إنقاذ طريق',
        rateLabel: '10%',
        profit: roadsideFeeSummary.appFeeTotal,
        completedProfit: roadsideFeeSummary.completedAppFee,
        count: roadsideFeeSummary.count,
        countLabel: 'بلاغ',
        color: '#D97706',
        bgBadge: 'bg-orange-50 border-orange-200 text-orange-900',
      },
      {
        id: 'craftsman',
        name: 'سند صنايعي (10%)',
        shortName: 'سند صنايعي',
        rateLabel: '10%',
        profit: craftsmanFeeSummary.appFeeTotal,
        completedProfit: craftsmanFeeSummary.completedAppFee,
        count: craftsmanFeeSummary.count,
        countLabel: 'طلب',
        color: '#0F766E',
        bgBadge: 'bg-teal-50 border-teal-200 text-teal-900',
      },
      {
        id: 'water_tankers',
        name: 'سند عربيات المياه (8%)',
        shortName: 'عربيات المياه',
        rateLabel: '8%',
        profit: waterTankerFeeSummary.appFeeTotal,
        completedProfit: waterTankerFeeSummary.completedAppFee,
        count: waterTankerFeeSummary.count,
        countLabel: 'طلب',
        color: '#0891B2',
        bgBadge: 'bg-cyan-50 border-cyan-200 text-cyan-900',
      },
      {
        id: 'car_sales',
        name: 'عمولات بيع عربيتك',
        shortName: 'بيع عربيتك',
        rateLabel: '3000-5000 ج.م',
        profit: carSalesFeeSummary.appFeeTotal,
        completedProfit: carSalesFeeSummary.completedAppFee,
        count: carSalesFeeSummary.count,
        countLabel: 'صفقة',
        color: '#7C3AED',
        bgBadge: 'bg-violet-50 border-violet-200 text-violet-900',
      },
    ];

    const grandTotalProfit =
      Math.round(services.reduce((acc, s) => acc + s.profit, 0) * 100) / 100;
    const grandCompletedProfit =
      Math.round(services.reduce((acc, s) => acc + s.completedProfit, 0) * 100) / 100;
    const grandTotalCount = services.reduce((acc, s) => acc + s.count, 0);
    const servicesWithShare = services.map((s) => ({
      ...s,
      sharePercent:
        grandTotalProfit > 0 ? Math.round((s.profit / grandTotalProfit) * 1000) / 10 : 0,
    }));
    const topService = [...servicesWithShare].sort((a, b) => b.profit - a.profit)[0] ?? null;

    return {
      services: servicesWithShare,
      grandTotalProfit,
      grandCompletedProfit,
      grandTotalCount,
      topService: topService && topService.profit > 0 ? topService : null,
    };
  }, [
    selectedPeriodSummary,
    errandFeeSummary,
    intercityFeeSummary,
    roadsideFeeSummary,
    craftsmanFeeSummary,
    waterTankerFeeSummary,
    carSalesFeeSummary,
  ]);

  function handleExportUnifiedCsv() {
    const headers = [
      'الخدمة',
      'نسبة عمولة التطبيق',
      'عدد العمليات في الفترة',
      'إجمالي أرباح التطبيق في الفترة (ج.م)',
      'الأرباح المحققة / المكتملة (ج.م)',
      'نسبة المساهمة من إجمالي الأرباح (%)',
    ];
    const rows = unifiedProfits.services.map((s) => [
      s.name,
      s.rateLabel,
      s.count,
      s.profit,
      s.completedProfit,
      `${s.sharePercent}%`,
    ]);
    rows.push([
      'صافي أرباح التطبيق الكلي (جميع الخدمات)',
      '5% - 10%',
      unifiedProfits.grandTotalCount,
      unifiedProfits.grandTotalProfit,
      unifiedProfits.grandCompletedProfit,
      '100%',
    ]);
    downloadArabicCsv(`sanad-unified-all-services-profits-${selectedMonth}.csv`, headers, rows);
  }

  return (
    <div className="space-y-6">
      {/* Header Banner — Strictly Private to Site Owner */}
      <div className="bg-[#13202C] text-white rounded-2xl p-6 sm:p-7 border border-slate-800 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-500/20 border border-amber-400/30 text-[#F59E0B] text-[11px] font-bold">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>صفحة سرّية خاصة بصاحب الموقع فقط — غير ظاهرة على الموقع</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
              لوحة أرباح تطبيق سند الشاملة (المتجر 5% + كل الخدمات)
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              تجميع لحظي وشامل لصافي أرباح التطبيق من{' '}
              <strong className="text-[#F59E0B]">منتجات التجار (5%)</strong> وعمولات{' '}
              <strong className="text-emerald-300">
                وصلي طلب · سند كار محافظات · إنقاذ طريق · صنايعي (10%) · عربيات المياه (8%) · بيع عربيتك
              </strong>{' '}
              في مكان واحد شهراً بشهر.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 print:hidden">
            <button
              type="button"
              onClick={onBackToOwner}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>العودة للوحة صاحب الموقع</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>طباعة / PDF</span>
            </button>
            <button
              type="button"
              onClick={handleExportMonthlyCsv}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-bold transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>تصدير التقرير الشهري (Excel)</span>
            </button>
          </div>
        </div>
      </div>

      {/* Period & Scope Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#C86D24]" />
            <label htmlFor="profit-month-select" className="text-xs font-bold text-[#13202C]">
              اختر الشهر:
            </label>
            <select
              id="profit-month-select"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="text-xs font-bold px-3 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg text-[#13202C] focus:outline-none focus:border-[#C86D24] cursor-pointer"
            >
              <option value="all">جميع الشهور (إجمالي تراكمي)</option>
              {monthlyLedger.map((m) => (
                <option key={m.monthKey} value={m.monthKey}>
                  {m.monthLabel} ({formatEGP(m.appProfitTotal)})
                </option>
              ))}
            </select>
          </div>

          <select
            value={statusScope}
            onChange={(e) => setStatusScope(e.target.value as 'active' | 'delivered')}
            aria-label="نطاق حالة الطلبات"
            className="text-xs font-semibold px-3 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg text-[#13202C] focus:outline-none focus:border-[#C86D24] cursor-pointer"
          >
            <option value="active">جميع الطلبات الفعّالة (عدا الملغاة)</option>
            <option value="delivered">الطلبات المُسلّمة فقط</option>
          </select>
        </div>

        <div className="text-xs text-slate-500">
          الفترة المعروضة:{' '}
          <strong className="text-[#13202C]">{selectedPeriodSummary.label}</strong>
        </div>
      </div>

      {/* UNIFIED ALL-SERVICES PROFITS SUMMARY & COMPARATIVE CHART */}
      <section className="bg-white border-2 border-[#13202C]/15 rounded-2xl shadow-sm overflow-hidden">
        <div className="bg-gradient-to-l from-[#13202C] via-[#1B2D3E] to-[#13202C] text-white p-5 sm:p-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-[11px] font-extrabold">
                <Layers className="w-3.5 h-3.5" />
                <span>صافي أرباح التطبيق الموحّد — {selectedPeriodSummary.label}</span>
              </div>
              <div className="flex flex-wrap items-baseline gap-3">
                <span className="font-mono-nums text-3xl sm:text-4xl font-black text-white tabular-nums">
                  {loading ? '—' : formatEGP(unifiedProfits.grandTotalProfit)}
                </span>
                <span className="text-xs font-bold text-emerald-300">
                  (مُحقّق / مكتمل: {formatEGP(unifiedProfits.grandCompletedProfit)})
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
                <span>
                  إجمالي العمليات المُربحة:{' '}
                  <strong className="text-white font-mono-nums">
                    {unifiedProfits.grandTotalCount.toLocaleString('ar-EG')}
                  </strong>{' '}
                  عملية عبر 5 خدمات
                </span>
                {unifiedProfits.topService && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 font-bold">
                    <Award className="w-3.5 h-3.5" />
                    <span>
                      الأعلى ربحية: {unifiedProfits.topService.name} (
                      {unifiedProfits.topService.sharePercent}%)
                    </span>
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={handleExportUnifiedCsv}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-extrabold transition cursor-pointer shrink-0 print:hidden"
            >
              <Download className="w-3.5 h-3.5" />
              <span>تصدير الملخص الموحّد (CSV)</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 p-5">
          {/* 5 Services Breakdown List with Progress Share Bars */}
          <div className="xl:col-span-6 space-y-2.5">
            <h3 className="text-xs font-extrabold text-[#13202C] mb-2">
              توزيع الأرباح حسب الخدمة ({selectedPeriodSummary.label})
            </h3>
            {unifiedProfits.services.map((svc) => (
              <div
                key={svc.id}
                className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: svc.color }}
                    />
                    <span className="font-extrabold text-[#13202C]">{svc.name}</span>
                    <span className="text-[11px] font-bold text-slate-500 font-mono-nums">
                      ({svc.count} {svc.countLabel})
                    </span>
                  </div>
                  <div className="flex items-center gap-2 font-mono-nums">
                    <span className="font-black text-[#13202C] text-sm">
                      {formatEGP(svc.profit)}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-extrabold text-slate-700">
                      {svc.sharePercent}%
                    </span>
                  </div>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.max(svc.profit > 0 ? 4 : 0, Math.min(100, svc.sharePercent))}%`,
                      backgroundColor: svc.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Comparative Multi-Service Bar Chart */}
          <div className="xl:col-span-6 flex flex-col rounded-xl border border-slate-200 bg-[#F8F9FA] p-4">
            <div className="mb-3">
              <h3 className="text-xs sm:text-sm font-extrabold text-[#13202C]">
                رسم بياني مقارن لأرباح خدمات سند ({selectedPeriodSummary.label})
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                مقارنة مباشرة بين صافي أرباح المتجر والخدمات الأربع (ج.م)
              </p>
            </div>
            <div className="flex-1 min-h-[250px] w-full">
              <SimpleBarChart
                height={250}
                tooltipPrefix="الخدمة"
                data={unifiedProfits.services.map((entry) => ({
                  label: entry.shortName,
                  profit: entry.profit,
                  color: entry.color,
                }))}
                series={[{ key: 'profit', name: 'صافي ربح التطبيق', color: '#059669' }]}
                formatValue={(val) => formatEGP(val)}
              />
            </div>
          </div>
        </div>
      </section>

      {/* 4 Core KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-gradient-to-br from-emerald-50 to-white border-2 border-emerald-200 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-900">
              أرباح التطبيق 5% ({selectedPeriodSummary.label})
            </span>
            <Coins className="w-5 h-5 text-emerald-600" />
          </div>
          <div className="mt-2 font-mono-nums text-3xl font-extrabold text-emerald-700 tabular-nums">
            {loading ? '—' : formatEGP(selectedPeriodSummary.appProfitTotal)}
          </div>
          <div className="mt-1.5 text-[11px] text-emerald-800/80 flex items-center gap-2 flex-wrap">
            <span>مُسلّم: {formatEGP(selectedPeriodSummary.deliveredProfit)}</span>
            <span>·</span>
            <span>قيد التوصيل: {formatEGP(selectedPeriodSummary.inProgressProfit)}</span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              إجمالي أرباح الـ 5% (كل الشهور)
            </span>
            <TrendingUp className="w-5 h-5 text-[#C86D24]" />
          </div>
          <div className="mt-2 font-mono-nums text-2xl font-extrabold text-[#13202C] tabular-nums">
            {loading ? '—' : formatEGP(allTimeTotals.appProfitTotal)}
          </div>
          <div className="mt-1.5 text-[11px] text-slate-500">
            عبر {monthlyLedger.length} شهر · {allTimeTotals.ordersCount} طلب يحتوي منتجات تجار
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              منتجات التجار المؤكدة (+5%)
            </span>
            <PackageCheck className="w-5 h-5 text-[#13202C]" />
          </div>
          <div className="mt-2 font-mono-nums text-2xl font-extrabold text-[#13202C] tabular-nums">
            {loading ? '—' : confirmedMerchantProducts.length.toLocaleString('ar-EG')}
            <span className="text-sm font-semibold text-slate-400 mr-1">
              / {merchantProducts.length}
            </span>
          </div>
          <div className="mt-1.5 text-[11px] text-slate-500">
            {pendingConfirmationCount > 0 ? (
              <span className="text-amber-700 font-semibold">
                {pendingConfirmationCount} منتج بانتظار تأكيد المشرف
              </span>
            ) : (
              <span className="text-emerald-700 font-semibold">جميع منتجات التجار مؤكدة ✓</span>
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              مبيعات منتجات التجار ({selectedPeriodSummary.label})
            </span>
            <Store className="w-5 h-5 text-[#C86D24]" />
          </div>
          <div className="mt-2 font-mono-nums text-2xl font-extrabold text-[#13202C] tabular-nums">
            {loading ? '—' : formatEGP(selectedPeriodSummary.merchantOriginalSales)}
          </div>
          <div className="mt-1.5 text-[11px] text-slate-500">
            {selectedPeriodSummary.unitsSold.toLocaleString('ar-EG')} وحدة مباعة في{' '}
            {selectedPeriodSummary.ordersCount.toLocaleString('ar-EG')} طلب
          </div>
        </div>
      </div>

      {/* Monthly Chart + Monthly Ledger Table */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
        {/* Monthly Bar Chart */}
        <section className="xl:col-span-2 bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
          <div className="mb-4">
            <h2 className="font-display text-base font-bold text-[#13202C] flex items-center gap-2">
              <Percent className="w-4 h-4 text-[#C86D24]" />
              <span>تطور أرباح الـ 5% شهرياً</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              إجمالي أرباح نسبة الـ 5% من مبيعات منتجات التجار لكل شهر (ج.م)
            </p>
          </div>

          <div className="flex-1 min-h-[260px] w-full">
            <SimpleBarChart
              height={260}
              tooltipPrefix="الشهر"
              data={chartData.map((row) => ({
                label: row.shortLabel,
                appProfitTotal: row.appProfitTotal,
              }))}
              series={[{ key: 'appProfitTotal', name: 'أرباح التطبيق (5%)', color: '#059669' }]}
              formatValue={(val) => formatEGP(val)}
            />
          </div>
        </section>

        {/* Month-by-Month Ledger Table */}
        <section className="xl:col-span-3 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-[#13202C]">
                سجل أرباح الـ 5% كل شهر على حدة
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                اضغط على أي شهر لعرض تفاصيل التجار والمنتجات الخاصة به
              </p>
            </div>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-right border-collapse min-w-[580px]">
              <thead>
                <tr className="bg-[#F8F9FA] border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <th className="py-3 px-4">الشهر</th>
                  <th className="py-3 px-3">الطلبات / الوحدات</th>
                  <th className="py-3 px-3">مبيعات التجار (الأصلي)</th>
                  <th className="py-3 px-3">أرباح التطبيق 5%</th>
                  <th className="py-3 px-3">المُسلّم (5%)</th>
                  <th className="py-3 px-3">قيد التوصيل</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {monthlyLedger.map((row) => {
                  const isSelected = selectedMonth === row.monthKey;
                  return (
                    <tr
                      key={row.monthKey}
                      onClick={() => setSelectedMonth(row.monthKey)}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-emerald-50/70' : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[#13202C]">{row.monthLabel}</span>
                          {row.monthKey === currentMonthKey && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-[#9A4E12]">
                              الحالي
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono-nums text-slate-600">
                        <span className="font-bold text-[#13202C]">{row.ordersCount}</span> طلب ·{' '}
                        {row.unitsSold} وحدة
                      </td>
                      <td className="py-3 px-3 font-mono-nums font-semibold text-[#13202C]">
                        {formatEGP(row.merchantOriginalSales)}
                      </td>
                      <td className="py-3 px-3 font-mono-nums font-extrabold text-emerald-700 text-sm">
                        {formatEGP(row.appProfitTotal)}
                      </td>
                      <td className="py-3 px-3 font-mono-nums text-emerald-700">
                        {formatEGP(row.deliveredProfit)}
                      </td>
                      <td className="py-3 px-3 font-mono-nums text-amber-700">
                        {formatEGP(row.inProgressProfit)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Per-Merchant Monthly 5% Profit Breakdown */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-[#13202C]">
              تفصيل أرباح الـ 5% حسب كل تاجر — {selectedPeriodSummary.label}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              يوضح نصيب أرباح التطبيق (5%) الناتج من مبيعات منتجات كل تاجر في الفترة المحددة
            </p>
          </div>
          <span className="text-xs font-bold text-slate-500">
            إجمالي التجار: {merchantBreakdownRows.length}
          </span>
        </div>

        {merchantBreakdownRows.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            لا توجد منتجات تجار أو مبيعات مسجّلة حتى الآن.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse min-w-[760px]">
              <thead>
                <tr className="bg-[#F8F9FA] border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <th className="py-3 px-4">التاجر / المحل</th>
                  <th className="py-3 px-3">حالة المنتجات</th>
                  <th className="py-3 px-3">الطلبات / الوحدات</th>
                  <th className="py-3 px-3">مبيعات التاجر (السعر الأصلي)</th>
                  <th className="py-3 px-3">أرباح التطبيق 5%</th>
                  <th className="py-3 px-3">من الطلبات المُسلّمة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {merchantBreakdownRows.map((m) => (
                  <tr key={m.merchantId} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-bold text-[#13202C]">{m.shopName}</div>
                      <div className="text-[11px] text-slate-500">{m.ownerName}</div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>{m.confirmedProductsCount} مؤكد (+5%)</span>
                        </span>
                        {m.pendingProductsCount > 0 && (
                          <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold">
                            {m.pendingProductsCount} معلق
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono-nums">
                      <span className="font-bold text-[#13202C]">{m.ordersCount}</span> طلب ·{' '}
                      <span className="text-slate-600">{m.unitsSold} وحدة</span>
                    </td>
                    <td className="py-3 px-3 font-mono-nums font-semibold text-[#13202C]">
                      {formatEGP(m.merchantOriginalSales)}
                    </td>
                    <td className="py-3 px-3 font-mono-nums font-extrabold text-emerald-700 text-sm">
                      {formatEGP(m.appProfitTotal)}
                    </td>
                    <td className="py-3 px-3 font-mono-nums text-emerald-700">
                      {formatEGP(m.deliveredProfit)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Product-Level 5% Margin & Monthly Sales Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-[#13202C]">
              تفصيل منتجات التجار وقيمة الـ 5% لكل منتج ({productRows.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              يظهر هنا سعر التاجر الأصلي مقابل هامش الـ 5% المخفي وأرباح كل منتج خلال {selectedPeriodSummary.label}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <select
              value={merchantFilter}
              onChange={(e) => setMerchantFilter(e.target.value)}
              aria-label="تصفية حسب التاجر"
              className="text-xs px-3 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg font-semibold text-[#13202C] focus:outline-none focus:border-[#C86D24] cursor-pointer"
            >
              <option value="all">جميع التجار</option>
              {merchantBreakdownRows.map((m) => (
                <option key={m.merchantId} value={m.merchantId}>
                  {m.shopName}
                </option>
              ))}
            </select>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="بحث بالمنتج أو التاجر..."
                className="text-xs pr-8 pl-3 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
              />
            </div>

            <button
              type="button"
              onClick={handleExportProductsCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#13202C] hover:bg-[#C86D24] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>تصدير المنتجات</span>
            </button>
          </div>
        </div>

        {productRows.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            لا توجد منتجات تجار مطابقة للبحث حالياً.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse min-w-[860px]">
              <thead>
                <tr className="bg-[#F8F9FA] border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <th className="py-3 px-4">المنتج والتاجر</th>
                  <th className="py-3 px-3">حالة التأكيد</th>
                  <th className="py-3 px-3">سعر التاجر الأصلي</th>
                  <th className="py-3 px-3">ربح التطبيق 5% / وحدة</th>
                  <th className="py-3 px-3">السعر الداخلي (+5%)</th>
                  <th className="py-3 px-3">المباع ({selectedPeriodSummary.label})</th>
                  <th className="py-3 px-4 text-left">إجمالي أرباح 5% للفترة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {productRows.map((p) => (
                  <tr key={p.productId} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-bold text-[#13202C]">{p.productName}</div>
                      <div className="text-[11px] text-slate-500">
                        {p.merchantShopName} · {p.categoryName} · {p.unitLabel}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      {p.supervisorPriceConfirmed ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>مؤكد (+5%)</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold">
                          بانتظار تأكيد المشرف
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 font-mono-nums font-semibold text-[#13202C]">
                      {formatEGP(p.merchantOriginalPrice)}
                    </td>
                    <td className="py-3 px-3 font-mono-nums font-bold text-[#C86D24]">
                      {p.supervisorPriceConfirmed ? `+ ${formatEGP(p.unitAppProfit)}` : '—'}
                    </td>
                    <td className="py-3 px-3 font-mono-nums font-bold text-[#13202C]">
                      {formatEGP(p.markedUpBasePrice)}
                    </td>
                    <td className="py-3 px-3 font-mono-nums text-slate-600">
                      {p.unitsSoldInPeriod} وحدة
                    </td>
                    <td className="py-3 px-4 text-left font-mono-nums font-extrabold text-emerald-700">
                      {formatEGP(p.profitInPeriod)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {/* Sanad Wassali Talab 10% Automatic App Service Fee Report */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-orange-50 border border-orange-200 text-[#C86D24] flex items-center justify-center shrink-0">
              <Bike className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#13202C]">
                أرباح رسوم خدمة «سند وصلي طلب» ({ERRAND_APP_SERVICE_FEE_PERCENT}% تلقائياً) —{' '}
                {selectedPeriodSummary.label}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                نسبة الـ 10% التلقائية غير المرئية للعميل المضافة على أسعار توصيل طلبات الدليفري الخارجية
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-extrabold font-mono-nums">
              أرباح 10%: {formatEGP(errandFeeSummary.appFeeTotal)}
            </span>
            <span className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 font-bold font-mono-nums">
              {errandFeeSummary.count} طلب
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 p-4 bg-[#F8F9FA] border-b border-slate-200">
          <div className="bg-white border border-slate-200 rounded-xl p-3">
            <div className="text-[11px] text-slate-500">عدد الطلبات</div>
            <div className="font-mono-nums text-lg font-extrabold text-[#13202C] mt-0.5">
              {errandFeeSummary.count}
            </div>
            <div className="text-[10px] text-slate-500">مُسلّم: {errandFeeSummary.deliveredCount}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-3">
            <div className="text-[11px] text-slate-500">إجمالي أسعار التوصيل الأساسية</div>
            <div className="font-mono-nums text-lg font-extrabold text-[#13202C] mt-0.5">
              {formatEGP(errandFeeSummary.baseTotal)}
            </div>
          </div>
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
            <div className="text-[11px] font-bold text-emerald-800">أرباح التطبيق 10%</div>
            <div className="font-mono-nums text-lg font-extrabold text-emerald-700 mt-0.5">
              {formatEGP(errandFeeSummary.appFeeTotal)}
            </div>
            <div className="text-[10px] text-emerald-800">
              مُسلّم: {formatEGP(errandFeeSummary.deliveredAppFee)}
            </div>
          </div>
          <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3">
            <div className="text-[11px] font-bold text-[#9A4E12]">إجمالي العملاء</div>
            <div className="font-mono-nums text-lg font-extrabold text-[#C86D24] mt-0.5">
              {formatEGP(errandFeeSummary.customerTotal)}
            </div>
          </div>
        </div>

        {errandFeeSummary.rows.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            لا توجد طلبات «سند وصلي طلب» مسجّلة في هذه الفترة.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse min-w-[740px]">
              <thead>
                <tr className="bg-[#F8F9FA] border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <th className="py-2.5 px-4">رقم الطلب</th>
                  <th className="py-2.5 px-3">العميل / المستلم</th>
                  <th className="py-2.5 px-3">المندوب</th>
                  <th className="py-2.5 px-3">سعر التوصيل الأساسي</th>
                  <th className="py-2.5 px-3">رسوم التطبيق 10%</th>
                  <th className="py-2.5 px-3">الإجمالي للعميل</th>
                  <th className="py-2.5 px-4">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {errandFeeSummary.rows.map((e) => {
                  const st = ERRAND_STATUS_META[e.status] || ERRAND_STATUS_META.pending_review;
                  return (
                    <tr key={e.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-mono-nums font-bold text-[#13202C]">
                        {e.errandNumber}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-[#13202C]">{e.customerName}</div>
                        <div className="text-[11px] text-slate-500">إلى: {e.recipientName}</div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">
                        {e.assignedCourierName || '—'}
                      </td>
                      <td className="py-2.5 px-3 font-mono-nums text-slate-700">
                        {formatEGP(e.deliveryFeeBase)}
                      </td>
                      <td className="py-2.5 px-3 font-mono-nums font-extrabold text-emerald-700">
                        + {formatEGP(e.appServiceFeeAmount)}
                      </td>
                      <td className="py-2.5 px-3 font-mono-nums font-bold text-[#C86D24]">
                        {formatEGP(e.finalCustomerFee)}
                      </td>
                      <td className="py-2.5 px-4">
                        <span
                          className={`inline-block text-[11px] font-semibold px-2 py-0.5 rounded border ${st.bgClass} ${st.textClass}`}
                        >
                          {st.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Sanad Car Inter-Governorate Hidden 10% App Fee Report */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-sky-50 border border-sky-200 text-sky-800 flex items-center justify-center shrink-0">
              <Compass className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#13202C]">
                أرباح توصيل المحافظات — «سند كار» ({INTERCITY_APP_FEE_PERCENT}% مخفية على العميل) —{' '}
                {selectedPeriodSummary.label}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                نسبة الـ 10% المخفية المضافة على العميل (ولا تُخصم من صاحب السيارة)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-extrabold font-mono-nums">
              أرباح 10%: {formatEGP(intercityFeeSummary.appFeeTotal)}
            </span>
            <span className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 font-bold font-mono-nums">
              {intercityFeeSummary.count} رحلة
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 p-4 bg-[#F8F9FA] border-b border-slate-200">
          <div className="bg-white border border-slate-200 rounded-xl p-3">
            <div className="text-[11px] text-slate-500">عدد الرحلات المسعّرة</div>
            <div className="font-mono-nums text-lg font-extrabold text-[#13202C] mt-0.5">
              {intercityFeeSummary.count}
            </div>
            <div className="text-[10px] text-slate-500">مكتمل: {intercityFeeSummary.completedCount}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-3">
            <div className="text-[11px] text-slate-500">صافي أصحاب السيارات</div>
            <div className="font-mono-nums text-lg font-extrabold text-[#13202C] mt-0.5">
              {formatEGP(intercityFeeSummary.driverNetTotal)}
            </div>
          </div>
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
            <div className="text-[11px] font-bold text-emerald-800">أرباح التطبيق 10%</div>
            <div className="font-mono-nums text-lg font-extrabold text-emerald-700 mt-0.5">
              {formatEGP(intercityFeeSummary.appFeeTotal)}
            </div>
            <div className="text-[10px] text-emerald-800">
              مكتمل: {formatEGP(intercityFeeSummary.completedAppFee)}
            </div>
          </div>
          <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3">
            <div className="text-[11px] font-bold text-[#9A4E12]">إجمالي العملاء</div>
            <div className="font-mono-nums text-lg font-extrabold text-[#C86D24] mt-0.5">
              {formatEGP(intercityFeeSummary.customerTotal)}
            </div>
          </div>
        </div>

        {intercityFeeSummary.rows.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            لا توجد رحلات محافظات مسعّرة في هذه الفترة.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse min-w-[740px]">
              <thead>
                <tr className="bg-[#F8F9FA] border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <th className="py-2.5 px-4">رقم الطلب</th>
                  <th className="py-2.5 px-3">العميل / المحافظة</th>
                  <th className="py-2.5 px-3">التاريخ</th>
                  <th className="py-2.5 px-3">صافي صاحب السيارة</th>
                  <th className="py-2.5 px-3">رسوم التطبيق 10%</th>
                  <th className="py-2.5 px-3">الإجمالي للعميل</th>
                  <th className="py-2.5 px-4">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {intercityFeeSummary.rows.map((r) => {
                  const st = CAR_INTERCITY_STATUS_META[r.status] || CAR_INTERCITY_STATUS_META.pending_quote;
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-mono-nums font-bold text-[#13202C]">
                        {r.requestNumber}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-[#13202C]">{r.customerName}</div>
                        <div className="text-[11px] text-slate-500">إلى: {r.destinationGovernorate}</div>
                      </td>
                      <td className="py-2.5 px-3 font-mono-nums text-slate-700">
                        {r.travelDate} • {r.travelTime}
                      </td>
                      <td className="py-2.5 px-3 font-mono-nums text-slate-700">
                        {formatEGP(r.driverNetPriceEgp)}
                      </td>
                      <td className="py-2.5 px-3 font-mono-nums font-extrabold text-emerald-700">
                        + {formatEGP(r.appFeeAmountEgp)}
                      </td>
                      <td className="py-2.5 px-3 font-mono-nums font-bold text-[#C86D24]">
                        {formatEGP(r.customerTotalEgp)}
                      </td>
                      <td className="py-2.5 px-4">
                        <span
                          className={`inline-block text-[11px] font-semibold px-2 py-0.5 rounded border ${st.bgClass} ${st.textClass}`}
                        >
                          {st.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Sanad Roadside Assistance Hidden 10% App Fee Section */}
      <section className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#C86D24] text-white flex items-center justify-center shrink-0">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#13202C]">
                أرباح «سند إنقاذ طريق» ({ROADSIDE_APP_FEE_PERCENT}% مخفية على العميل) —{' '}
                {selectedPeriodSummary.label}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                نسبة الـ 10% المخفية المضافة على العميل (100% لصاحب الونش / الفني بدون خصم)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-extrabold font-mono-nums">
              أرباح 10%: {formatEGP(roadsideFeeSummary.appFeeTotal)}
            </span>
            <span className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 font-bold font-mono-nums">
              {roadsideFeeSummary.count} بلاغ
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 p-4 bg-[#F8F9FA] border-b border-slate-200">
          <div className="bg-white border border-slate-200 rounded-xl p-3">
            <div className="text-[11px] text-slate-500">عدد البلاغات المسعّرة</div>
            <div className="font-mono-nums text-lg font-extrabold text-[#13202C] mt-0.5">
              {roadsideFeeSummary.count}
            </div>
            <div className="text-[10px] text-slate-500">مكتمل: {roadsideFeeSummary.completedCount}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-3">
            <div className="text-[11px] text-slate-500">صافي الأوناش والفنيين</div>
            <div className="font-mono-nums text-lg font-extrabold text-[#13202C] mt-0.5">
              {formatEGP(roadsideFeeSummary.providerNetTotal)}
            </div>
          </div>
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
            <div className="text-[11px] font-bold text-emerald-800">أرباح التطبيق 10%</div>
            <div className="font-mono-nums text-lg font-extrabold text-emerald-700 mt-0.5">
              {formatEGP(roadsideFeeSummary.appFeeTotal)}
            </div>
            <div className="text-[10px] text-emerald-800">
              مكتمل: {formatEGP(roadsideFeeSummary.completedAppFee)}
            </div>
          </div>
          <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3">
            <div className="text-[11px] font-bold text-[#9A4E12]">إجمالي العملاء</div>
            <div className="font-mono-nums text-lg font-extrabold text-[#C86D24] mt-0.5">
              {formatEGP(roadsideFeeSummary.customerTotal)}
            </div>
          </div>
        </div>

        {roadsideFeeSummary.rows.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            لا توجد بلاغات إنقاذ طريق مسعّرة في هذه الفترة.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse min-w-[740px]">
              <thead>
                <tr className="bg-[#F8F9FA] border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <th className="py-2.5 px-4">رقم البلاغ</th>
                  <th className="py-2.5 px-3">العميل / الخدمة</th>
                  <th className="py-2.5 px-3">الطريق / الوحدة</th>
                  <th className="py-2.5 px-3">صافي الوحدة</th>
                  <th className="py-2.5 px-3">رسوم التطبيق 10%</th>
                  <th className="py-2.5 px-3">الإجمالي للعميل</th>
                  <th className="py-2.5 px-4">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {roadsideFeeSummary.rows.map((r) => {
                  const st = ROADSIDE_STATUS_META[r.status] || ROADSIDE_STATUS_META.pending_dispatch;
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-mono-nums font-bold text-[#13202C]">
                        {r.requestNumber}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-[#13202C]">{r.customerName}</div>
                        <div className="text-[11px] text-slate-500">
                          {ROADSIDE_SERVICE_META[r.serviceType]?.shortLabel}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="text-slate-700 truncate max-w-[160px]">{r.corridorLabel}</div>
                        <div className="text-[11px] text-slate-500">
                          {r.assignedProviderName || 'غير معيّن'}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono-nums text-slate-700">
                        {formatEGP(r.providerNetPriceEgp)}
                      </td>
                      <td className="py-2.5 px-3 font-mono-nums font-extrabold text-emerald-700">
                        + {formatEGP(r.appFeeAmountEgp)}
                      </td>
                      <td className="py-2.5 px-3 font-mono-nums font-bold text-[#C86D24]">
                        {formatEGP(r.customerTotalEgp)}
                      </td>
                      <td className="py-2.5 px-4">
                        <span
                          className={`inline-block text-[11px] font-semibold px-2 py-0.5 rounded border ${st.bgClass} ${st.textClass}`}
                        >
                          {st.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Sanad Craftsman Hidden 10% App Commission Report */}
      <section className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-700 text-white flex items-center justify-center shrink-0">
              <Wrench className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#13202C]">
                أرباح «سند صنايعي» ({CRAFTSMAN_APP_FEE_PERCENT}% مخفية على العميل) —{' '}
                {selectedPeriodSummary.label}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                عمولة الـ 10% المخفية المضافة على العميل (100% للصنايعي بدون خصم)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-extrabold font-mono-nums">
              أرباح 10%: {formatEGP(craftsmanFeeSummary.appFeeTotal)}
            </span>
            <span className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 font-bold font-mono-nums">
              {craftsmanFeeSummary.count} طلب
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 p-4 bg-[#F8F9FA] border-b border-slate-200">
          <div className="bg-white border border-slate-200 rounded-xl p-3">
            <div className="text-[11px] text-slate-500">عدد طلبات الصيانة المسعّرة</div>
            <div className="font-mono-nums text-lg font-extrabold text-[#13202C] mt-0.5">
              {craftsmanFeeSummary.count}
            </div>
            <div className="text-[10px] text-slate-500">مكتمل: {craftsmanFeeSummary.completedCount}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-3">
            <div className="text-[11px] text-slate-500">صافي الصنايعية</div>
            <div className="font-mono-nums text-lg font-extrabold text-[#13202C] mt-0.5">
              {formatEGP(craftsmanFeeSummary.craftsmanNetTotal)}
            </div>
          </div>
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
            <div className="text-[11px] font-bold text-emerald-800">عمولة التطبيق 10%</div>
            <div className="font-mono-nums text-lg font-extrabold text-emerald-700 mt-0.5">
              {formatEGP(craftsmanFeeSummary.appFeeTotal)}
            </div>
            <div className="text-[10px] text-emerald-800">
              مكتمل: {formatEGP(craftsmanFeeSummary.completedAppFee)}
            </div>
          </div>
          <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3">
            <div className="text-[11px] font-bold text-[#9A4E12]">إجمالي العملاء</div>
            <div className="font-mono-nums text-lg font-extrabold text-[#C86D24] mt-0.5">
              {formatEGP(craftsmanFeeSummary.customerTotal)}
            </div>
          </div>
        </div>

        {craftsmanFeeSummary.rows.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            لا توجد طلبات سند صنايعي مسعّرة في هذه الفترة.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse min-w-[740px]">
              <thead>
                <tr className="bg-[#F8F9FA] border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <th className="py-2.5 px-4">رقم الطلب</th>
                  <th className="py-2.5 px-3">العميل / التخصص</th>
                  <th className="py-2.5 px-3">المنطقة / الصنايعي</th>
                  <th className="py-2.5 px-3">صافي الصنايعي</th>
                  <th className="py-2.5 px-3">عمولة التطبيق 10%</th>
                  <th className="py-2.5 px-3">الإجمالي للعميل</th>
                  <th className="py-2.5 px-4">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {craftsmanFeeSummary.rows.map((r) => {
                  const st = CRAFTSMAN_STATUS_META[r.status] || CRAFTSMAN_STATUS_META.pending_review;
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-mono-nums font-bold text-[#13202C]">
                        {r.requestNumber}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-[#13202C]">{r.customerName}</div>
                        <div className="text-[11px] text-slate-500">
                          {CRAFTSMAN_TRADE_META[r.trade]?.shortLabel}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="text-slate-700 truncate max-w-[160px]">{r.areaLabel}</div>
                        <div className="text-[11px] text-slate-500">
                          {r.assignedCraftsmanName || 'غير معيّن'}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono-nums text-slate-700">
                        {formatEGP(r.craftsmanNetPriceEgp)}
                      </td>
                      <td className="py-2.5 px-3 font-mono-nums font-extrabold text-emerald-700">
                        + {formatEGP(r.appFeeAmountEgp)}
                      </td>
                      <td className="py-2.5 px-3 font-mono-nums font-bold text-[#C86D24]">
                        {formatEGP(r.customerTotalEgp)}
                      </td>
                      <td className="py-2.5 px-4">
                        <span
                          className={`inline-block text-[11px] font-semibold px-2 py-0.5 rounded border ${st.bgClass} ${st.textClass}`}
                        >
                          {st.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
