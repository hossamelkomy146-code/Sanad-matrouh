import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  CalendarDays,
  Download,
  Landmark,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  type ApartmentBooking,
  type CarIntercityRequest,
  type CarSaleListing,
  type CleaningRequest,
  type CompanyLimit,
  type CraftsmanRequest,
  type ErrandDelivery,
  FINANCIAL_ENTRY_CATEGORY_LABELS,
  type FinancialEntry,
  type FinancialEntryCategory,
  type FinancialEntryType,
  type HomeCareRequest,
  type LaundryRequest,
  type Merchant,
  type MovingRequest,
  type OccasionRequest,
  type Order,
  type Product,
  type ProductCost,
  type RoadsideRequest,
  type Supervisor,
  type WaterTankerRequest,
} from '../types';
import { logAdminAction } from '../utils/adminAuditLog';
import { downloadArabicCsv } from '../utils/exportUtils';
import { CompanyPayrollExportSection } from './CompanyPayrollExportSection';
import { MerchantSettlementsSection } from './MerchantSettlementsSection';
import { StaffLeaveRequestModal } from './StaffLeaveRequestModal';
import { StaffShiftStatusBar } from './StaffShiftStatusBar';

interface CfoDashboardViewProps {
  userUid: string;
  userEmail: string;
  userDisplayName: string;
  isSiteOwner: boolean;
  staffProfile: Supervisor | null;
  onOpenAppProfits: () => void;
  onBackToStore: () => void;
}

const EXPENSE_CATEGORIES: FinancialEntryCategory[] = [
  'salaries',
  'rent_utilities',
  'marketing',
  'logistics',
  'tech_infra',
  'incentives',
  'other_expense',
];

const REVENUE_CATEGORIES: FinancialEntryCategory[] = [
  'commission_income',
  'partner_fee',
  'other_revenue',
];

function getTodayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

export function CfoDashboardView({
  userUid,
  userEmail,
  userDisplayName,
  isSiteOwner,
  staffProfile,
  onOpenAppProfits,
  onBackToStore,
}: CfoDashboardViewProps) {
  const [activeTab, setActiveTab] = useState<'pnl' | 'ledger' | 'settlements' | 'payroll' | 'costs'>('pnl');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [recordCap, setRecordCap] = useState<number>(300);

  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [costsMap, setCostsMap] = useState<Record<string, number>>({});
  const [merchants, setMerchants] = useState<Merchant[]>([]);
  const [companyLimits, setCompanyLimits] = useState<Record<string, CompanyLimit>>({});
  const [entries, setEntries] = useState<FinancialEntry[]>([]);

  // Service revenues/commissions collections
  const [errands, setErrands] = useState<ErrandDelivery[]>([]);
  const [intercity, setIntercity] = useState<CarIntercityRequest[]>([]);
  const [roadside, setRoadside] = useState<RoadsideRequest[]>([]);
  const [craftsman, setCraftsman] = useState<CraftsmanRequest[]>([]);
  const [waterReqs, setWaterReqs] = useState<WaterTankerRequest[]>([]);
  const [carSales, setCarSales] = useState<CarSaleListing[]>([]);
  const [movingReqs, setMovingReqs] = useState<MovingRequest[]>([]);
  const [occasionReqs, setOccasionReqs] = useState<OccasionRequest[]>([]);
  const [homeCareReqs, setHomeCareReqs] = useState<HomeCareRequest[]>([]);
  const [cleaningReqs, setCleaningReqs] = useState<CleaningRequest[]>([]);
  const [laundryReqs, setLaundryReqs] = useState<LaundryRequest[]>([]);
  const [apartmentBookings, setApartmentBookings] = useState<ApartmentBooking[]>([]);

  // New Financial Ledger Entry form
  const [entryType, setEntryType] = useState<FinancialEntryType>('expense');
  const [category, setCategory] = useState<FinancialEntryCategory>('salaries');
  const [title, setTitle] = useState('');
  const [amountEgp, setAmountEgp] = useState('');
  const [entryDate, setEntryDate] = useState(getTodayIso);
  const [notes, setNotes] = useState('');
  const [savingEntry, setSavingEntry] = useState(false);

  // Wholesale Cost editor drafts
  const [costDrafts, setCostDrafts] = useState<Record<string, string>>({});
  const [savingCostId, setSavingCostId] = useState<string | null>(null);
  const [costSearch, setCostSearch] = useState('');

  // Leave request modal (CFO requests leave directly from Site Owner)
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);

  const fetchBoundedAnalytics = useCallback(
    async (cap: number, isManualRefresh = false) => {
      if (isManualRefresh) setRefreshing(true);
      const safeFetch = async <T,>(colName: string, colLimit = cap): Promise<T[]> => {
        try {
          const snap = await getDocs(query(collection(db, colName), limit(colLimit)));
          return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as T);
        } catch (err) {
          if (colName === 'orders' || colName === 'products' || colName === 'merchants' || colName === 'companyLimits') {
            handleFirestoreError(err, OperationType.LIST, colName);
          }
          return [];
        }
      };

      try {
        const [
          ordList,
          prodList,
          merchList,
          limitsList,
          errandList,
          intercityList,
          roadsideList,
          craftsmanList,
          waterList,
          carSaleList,
          movingList,
          occasionList,
          homeCareList,
          cleaningList,
          laundryList,
          aptList,
        ] = await Promise.all([
          safeFetch<Order>('orders', cap),
          safeFetch<Product>('products', Math.max(cap, 1000)),
          safeFetch<Merchant>('merchants', Math.max(cap, 300)),
          safeFetch<CompanyLimit>('companyLimits', 200),
          safeFetch<ErrandDelivery>('errandDeliveries', cap),
          safeFetch<CarIntercityRequest>('carIntercityRequests', cap),
          safeFetch<RoadsideRequest>('roadsideRequests', cap),
          safeFetch<CraftsmanRequest>('craftsmanRequests', cap),
          safeFetch<WaterTankerRequest>('waterTankerRequests', cap),
          safeFetch<CarSaleListing>('carSaleListings', cap),
          safeFetch<MovingRequest>('movingRequests', cap),
          safeFetch<OccasionRequest>('occasionRequests', cap),
          safeFetch<HomeCareRequest>('homeCareRequests', cap),
          safeFetch<CleaningRequest>('cleaningRequests', cap),
          safeFetch<LaundryRequest>('laundryRequests', cap),
          safeFetch<ApartmentBooking>('apartmentBookings', cap),
        ]);

        setOrders(ordList);
        setProducts(prodList);
        setMerchants(merchList);
        const limitsMap: Record<string, CompanyLimit> = {};
        limitsList.forEach((cl) => {
          limitsMap[cl.id] = cl;
        });
        setCompanyLimits(limitsMap);
        setErrands(errandList);
        setIntercity(intercityList);
        setRoadside(roadsideList);
        setCraftsman(craftsmanList);
        setWaterReqs(waterList);
        setCarSales(carSaleList);
        setMovingReqs(movingList);
        setOccasionReqs(occasionList);
        setHomeCareReqs(homeCareList);
        setCleaningReqs(cleaningList);
        setLaundryReqs(laundryList);
        setApartmentBookings(aptList);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    []
  );

  useEffect(() => {
    void fetchBoundedAnalytics(recordCap);
  }, [fetchBoundedAnalytics, recordCap]);

  // Keep live real-time listeners strictly on the 2 CFO-mutable collections (financialEntries & productCosts)
  useEffect(() => {
    const unsubs = [
      onSnapshot(
        query(collection(db, 'productCosts'), limit(1200)),
        (snap) => {
          const map: Record<string, number> = {};
          snap.docs.forEach((d) => {
            map[d.id] = (d.data() as ProductCost).costPrice;
          });
          setCostsMap(map);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'productCosts')
      ),
      onSnapshot(
        query(collection(db, 'financialEntries'), limit(400)),
        (snap) => {
          const list = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<FinancialEntry, 'id'>) }))
            .sort((a, b) => (b.entryDate || '').localeCompare(a.entryDate || ''));
          setEntries(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'financialEntries')
      ),
    ];
    return () => unsubs.forEach((u) => u());
  }, []);

  const pnl = useMemo(() => {
    const activeOrders = orders.filter((o) => o.status !== 'cancelled');
    const storeRevenue = activeOrders.reduce((s, o) => s + (o.finalTotal || 0), 0);
    const storeCogs = activeOrders.reduce((sum, o) => {
      return (
        sum +
        o.items.reduce((itemSum, it) => {
          const unitCost = costsMap[it.productId] ?? Math.round((it.basePrice || 0) * 0.82);
          return itemSum + unitCost * (it.quantity || 1);
        }, 0)
      );
    }, 0);
    const storeGrossProfit = storeRevenue - storeCogs;

    const errandComm = errands
      .filter((e) => e.status === 'delivered')
      .reduce((s, e) => s + (e.appServiceFeeAmount || 0), 0);
    const intercityComm = intercity
      .filter((r) => r.status === 'completed')
      .reduce((s, r) => s + (r.appFeeAmountEgp || 0), 0);
    const roadsideComm = roadside
      .filter((r) => r.status === 'completed')
      .reduce((s, r) => s + (r.appFeeAmountEgp || 0), 0);
    const craftsmanComm = craftsman
      .filter((r) => r.status === 'completed')
      .reduce((s, r) => s + (r.appFeeAmountEgp || 0), 0);
    const waterComm = waterReqs
      .filter((r) => r.status === 'completed')
      .reduce((s, r) => s + (r.appFeeEgp || 0), 0);
    const carSalesComm = carSales
      .filter((r) => r.status === 'sold')
      .reduce((s, r) => s + (r.commissionEgp || (r.priceEgp >= 1000000 ? 5000 : 3000)), 0);
    const movingComm = movingReqs
      .filter((r) => r.status === 'completed')
      .reduce((s, r) => s + Math.round((r.finalPriceEgp || 0) * 0.08), 0);
    const occasionsComm = occasionReqs
      .filter((r) => r.status === 'delivered')
      .reduce((s, r) => s + Math.round((r.finalPriceEgp || 0) * 0.08), 0);
    const homeCareComm = homeCareReqs
      .filter((r) => r.status === 'completed')
      .reduce((s, r) => s + (r.appFeeAmountEgp || 0), 0);
    const cleaningComm = cleaningReqs
      .filter((r) => r.status === 'completed')
      .reduce((s, r) => s + (r.appFeeAmountEgp || 0), 0);
    const laundryComm = laundryReqs
      .filter((r) => r.status === 'completed')
      .reduce((s, r) => s + Math.round((r.customerTotalEgp || 0) * 0.1), 0);
    const apartmentsComm = apartmentBookings
      .filter((r) => r.status === 'confirmed' || r.status === 'completed')
      .reduce((s, r) => {
        const fee =
          r.totalAppFeeEgp ??
          ((r.renterFeeEgp ?? 0) + (r.ownerFeeEgp ?? 0) || Math.round((r.estimatedTotalEgp || 0) * 0.1));
        return s + fee;
      }, 0);

    const servicesCommissionTotal =
      errandComm +
      intercityComm +
      roadsideComm +
      craftsmanComm +
      waterComm +
      carSalesComm +
      movingComm +
      occasionsComm +
      homeCareComm +
      cleaningComm +
      laundryComm +
      apartmentsComm;

    const extraRevenues = entries
      .filter((e) => e.entryType === 'revenue')
      .reduce((s, e) => s + (e.amountEgp || 0), 0);
    const operatingExpenses = entries
      .filter((e) => e.entryType === 'expense')
      .reduce((s, e) => s + (e.amountEgp || 0), 0);

    const totalGrossIncome = storeGrossProfit + servicesCommissionTotal + extraRevenues;
    const netProfit = totalGrossIncome - operatingExpenses;
    const totalTurnover = storeRevenue + servicesCommissionTotal + extraRevenues;

    const expenseByCategory: Record<string, number> = {};
    entries
      .filter((e) => e.entryType === 'expense')
      .forEach((e) => {
        expenseByCategory[e.category] = (expenseByCategory[e.category] || 0) + e.amountEgp;
      });

    return {
      storeRevenue,
      storeCogs,
      storeGrossProfit,
      errandComm,
      intercityComm,
      roadsideComm,
      craftsmanComm,
      waterComm,
      carSalesComm,
      movingComm,
      occasionsComm,
      homeCareComm,
      cleaningComm,
      laundryComm,
      apartmentsComm,
      servicesCommissionTotal,
      extraRevenues,
      operatingExpenses,
      totalGrossIncome,
      netProfit,
      totalTurnover,
      expenseByCategory,
    };
  }, [
    orders,
    costsMap,
    errands,
    intercity,
    roadside,
    craftsman,
    waterReqs,
    carSales,
    movingReqs,
    occasionReqs,
    homeCareReqs,
    cleaningReqs,
    laundryReqs,
    apartmentBookings,
    entries,
  ]);

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amountEgp);
    if (!title.trim() || !Number.isFinite(amt) || amt <= 0) return;

    setSavingEntry(true);
    const entryId = `fin_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const path = `financialEntries/${entryId}`;
    try {
      await setDoc(doc(db, 'financialEntries', entryId), {
        entryType,
        category,
        title: title.trim().slice(0, 160),
        amountEgp: Math.round(amt * 100) / 100,
        entryDate: /^\d{4}-\d{2}-\d{2}$/.test(entryDate) ? entryDate : getTodayIso(),
        notes: notes.trim().slice(0, 600),
        recordedByUid: userUid,
        recordedByName: (staffProfile?.name || userDisplayName || 'المدير المالي').slice(0, 120),
        recordedByRole: isSiteOwner ? 'owner' : 'cfo',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void logAdminAction({
        category: 'finance',
        action: entryType === 'expense' ? 'تسجيل مصروف بالدفتر المالي' : 'تسجيل إيراد بالدفتر المالي',
        summary: `${title.trim()} — ${Math.round(amt * 100) / 100} ج.م (${FINANCIAL_ENTRY_CATEGORY_LABELS[category] || category})`,
        targetId: entryId,
        targetLabel: title.trim(),
        actorUid: userUid,
        actorName: staffProfile?.name || userDisplayName || 'المدير المالي',
        actorRole: isSiteOwner ? 'owner' : 'cfo',
      });
      setTitle('');
      setAmountEgp('');
      setNotes('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    } finally {
      setSavingEntry(false);
    }
  };

  const handleDeleteEntry = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'financialEntries', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `financialEntries/${id}`);
    }
  };

  const handleSaveProductCost = async (productId: string) => {
    const raw = costDrafts[productId];
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1000000) return;
    setSavingCostId(productId);
    const path = `productCosts/${productId}`;
    try {
      await setDoc(doc(db, 'productCosts', productId), {
        productId,
        costPrice: Math.round(parsed * 100) / 100,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    } finally {
      setSavingCostId(null);
    }
  };

  const handleExportLedgerCsv = () => {
    downloadArabicCsv(
      `sanad-financial-ledger-${getTodayIso()}.csv`,
      ['التاريخ', 'النوع', 'البند', 'الوصف', 'المبلغ (ج.م)', 'بواسطة', 'ملاحظات'],
      entries.map((e) => [
        e.entryDate,
        e.entryType === 'expense' ? 'مصروف' : 'إيراد',
        FINANCIAL_ENTRY_CATEGORY_LABELS[e.category] || e.category,
        e.title,
        e.amountEgp,
        e.recordedByName,
        e.notes,
      ])
    );
  };

  const filteredProducts = useMemo(() => {
    const q = costSearch.trim().toLowerCase();
    return products.filter((p) => !q || p.name.toLowerCase().includes(q)).slice(0, 80);
  }, [products, costSearch]);

  return (
    <div dir="rtl" className="max-w-[1400px] mx-auto px-4 py-6 space-y-5">
      {/* Header */}
      <div className="bg-slate-950 text-white rounded-2xl border border-slate-800 px-6 py-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-amber-500/20 border border-amber-400/30 text-amber-300 flex items-center justify-center shrink-0">
            <Landmark className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold">لوحة الإدارة المالية والقوائم (CFO)</h1>
            <p className="text-xs text-slate-300 mt-0.5">
              صلاحية حصرية للمالك والمدير المالي · قائمة الدخل، الأرباح والخسائر، المصروفات، التسويات، وتكاليف الجملة
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <select
            value={recordCap}
            onChange={(e) => setRecordCap(Number(e.target.value))}
            aria-label="سقف السجلات لكل قسم"
            className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
          >
            <option value={300}>أحدث 300 سجل / قسم</option>
            <option value={600}>أحدث 600 سجل / قسم</option>
            <option value={1000}>أحدث 1000 سجل / قسم</option>
          </select>
          <button
            type="button"
            disabled={refreshing}
            onClick={() => void fetchBoundedAnalytics(recordCap, true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{refreshing ? 'جارٍ التحديث...' : 'تحديث البيانات'}</span>
          </button>
          <button
            type="button"
            onClick={onOpenAppProfits}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap"
          >
            <BarChart3 className="w-4 h-4" />
            <span>تقرير أرباح التطبيق التفصيلي</span>
          </button>
          {staffProfile && !isSiteOwner && (
            <button
              type="button"
              onClick={() => setLeaveModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <CalendarDays className="w-4 h-4" />
              <span>طلب إجازة للمالك</span>
            </button>
          )}
          <button
            type="button"
            onClick={onBackToStore}
            className="px-4 py-2 rounded-xl border border-slate-700 hover:bg-slate-800 text-xs font-semibold text-slate-200 whitespace-nowrap"
          >
            العودة للمتجر
          </button>
        </div>
      </div>

      {/* Live Shift Check-In & Handover Bar */}
      <StaffShiftStatusBar
        userUid={userUid}
        userEmail={userEmail}
        userDisplayName={userDisplayName}
        staffProfile={staffProfile}
        isSiteOwner={isSiteOwner}
      />

      {/* Top Financial KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500">إجمالي حجم الأعمال والإيرادات</div>
          <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {pnl.totalTurnover.toLocaleString('ar-EG')} ج.م
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            مبيعات المتجر: {pnl.storeRevenue.toLocaleString('ar-EG')} ج.م
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500">إجمالي هامش الربح والعمولات</div>
          <div className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
            {pnl.totalGrossIncome.toLocaleString('ar-EG')} ج.م
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            عمولات الخدمات: {pnl.servicesCommissionTotal.toLocaleString('ar-EG')} ج.م
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500">إجمالي المصروفات التشغيلية</div>
          <div className="text-2xl font-bold text-rose-700 mt-1 tabular-nums">
            {pnl.operatingExpenses.toLocaleString('ar-EG')} ج.م
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            {entries.filter((e) => e.entryType === 'expense').length} قيد مصروفات
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500">صافي الربح / الخسارة</div>
          <div
            className={`text-2xl font-bold mt-1 tabular-nums flex items-center gap-1.5 ${
              pnl.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {pnl.netProfit >= 0 ? (
              <TrendingUp className="w-5 h-5" />
            ) : (
              <TrendingDown className="w-5 h-5" />
            )}
            <span>{pnl.netProfit.toLocaleString('ar-EG')} ج.م</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {pnl.netProfit >= 0 ? 'صافي ربح تشغيلي' : 'صافي خسارة تشغيلية'}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-2xl border border-slate-200">
        {(
          [
            ['pnl', 'قائمة الدخل والأرباح والخسائر'],
            ['ledger', `المصروفات والإيرادات (${entries.length})`],
            ['settlements', 'تسويات التجار'],
            ['payroll', 'كشوفات رواتب الشركات'],
            ['costs', 'أسعار الجملة وتكلفة المنتجات'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap ${
              activeTab === id ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500 flex flex-col items-center gap-2">
          <Loader2 className="w-6 h-6 animate-spin text-slate-800" />
          <span className="text-xs">جارٍ إعداد القوائم المالية...</span>
        </div>
      ) : (
        <>
          {/* Tab 1: Income Statement (P&L) */}
          {activeTab === 'pnl' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 bg-slate-50">
                  <h2 className="text-base font-bold text-slate-900">قائمة الدخل التفصيلية (Income Statement)</h2>
                </div>
                <div className="divide-y divide-slate-100 text-sm">
                  <div className="px-5 py-3 flex justify-between">
                    <span className="text-slate-700">إيرادات مبيعات المتجر (الطلبات الفعالة)</span>
                    <span className="font-mono font-bold tabular-nums text-slate-900">
                      {pnl.storeRevenue.toLocaleString('ar-EG')} ج.م
                    </span>
                  </div>
                  <div className="px-5 py-3 flex justify-between">
                    <span className="text-slate-600">(-) تكلفة البضاعة المباعة (أسعار الجملة)</span>
                    <span className="font-mono font-semibold tabular-nums text-rose-700">
                      ({pnl.storeCogs.toLocaleString('ar-EG')}) ج.م
                    </span>
                  </div>
                  <div className="px-5 py-3 flex justify-between bg-emerald-50/60 font-bold">
                    <span className="text-emerald-950">مجمل ربح المتجر</span>
                    <span className="font-mono tabular-nums text-emerald-800">
                      {pnl.storeGrossProfit.toLocaleString('ar-EG')} ج.م
                    </span>
                  </div>
                  <div className="px-5 py-3 flex justify-between">
                    <span className="text-slate-700">(+) عمولات سند وصّلي طلب</span>
                    <span className="font-mono tabular-nums">{pnl.errandComm.toLocaleString('ar-EG')} ج.م</span>
                  </div>
                  <div className="px-5 py-3 flex justify-between">
                    <span className="text-slate-700">(+) عمولات سند كار (سفر المحافظات)</span>
                    <span className="font-mono tabular-nums">{pnl.intercityComm.toLocaleString('ar-EG')} ج.م</span>
                  </div>
                  <div className="px-5 py-3 flex justify-between">
                    <span className="text-slate-700">(+) عمولات سند إنقاذ طريق</span>
                    <span className="font-mono tabular-nums">{pnl.roadsideComm.toLocaleString('ar-EG')} ج.م</span>
                  </div>
                  <div className="px-5 py-3 flex justify-between">
                    <span className="text-slate-700">(+) عمولات سند صنايعي</span>
                    <span className="font-mono tabular-nums">{pnl.craftsmanComm.toLocaleString('ar-EG')} ج.م</span>
                  </div>
                  <div className="px-5 py-3 flex justify-between">
                    <span className="text-slate-700">(+) عمولات سند عربيات مياه (8%)</span>
                    <span className="font-mono tabular-nums">{pnl.waterComm.toLocaleString('ar-EG')} ج.م</span>
                  </div>
                  <div className="px-5 py-3 flex justify-between">
                    <span className="text-slate-700">(+) عمولات سند بيع عربيتك</span>
                    <span className="font-mono tabular-nums">{pnl.carSalesComm.toLocaleString('ar-EG')} ج.م</span>
                  </div>
                  <div className="px-5 py-3 flex justify-between">
                    <span className="text-slate-700">(+) عمولات نقل العفش والمناسبات</span>
                    <span className="font-mono tabular-nums">
                      {(pnl.movingComm + pnl.occasionsComm).toLocaleString('ar-EG')} ج.م
                    </span>
                  </div>
                  <div className="px-5 py-3 flex justify-between">
                    <span className="text-slate-700">(+) عمولات سند العلاج المنزلي (5%)</span>
                    <span className="font-mono tabular-nums">
                      {pnl.homeCareComm.toLocaleString('ar-EG')} ج.م
                    </span>
                  </div>
                  <div className="px-5 py-3 flex justify-between">
                    <span className="text-slate-700">(+) عمولات سند تنظيف المنازل (10%)</span>
                    <span className="font-mono tabular-nums">
                      {pnl.cleaningComm.toLocaleString('ar-EG')} ج.م
                    </span>
                  </div>
                  <div className="px-5 py-3 flex justify-between">
                    <span className="text-slate-700">(+) عمولات سند دراي كلين وسجاد (10%)</span>
                    <span className="font-mono tabular-nums">
                      {pnl.laundryComm.toLocaleString('ar-EG')} ج.م
                    </span>
                  </div>
                  <div className="px-5 py-3 flex justify-between">
                    <span className="text-slate-700">(+) عمولات سند شقق مصيفية وسنوية (10%)</span>
                    <span className="font-mono tabular-nums">
                      {pnl.apartmentsComm.toLocaleString('ar-EG')} ج.م
                    </span>
                  </div>
                  <div className="px-5 py-3 flex justify-between">
                    <span className="text-slate-700">(+) إيرادات إضافية مسجلة بالدفتر</span>
                    <span className="font-mono tabular-nums text-emerald-700">
                      {pnl.extraRevenues.toLocaleString('ar-EG')} ج.م
                    </span>
                  </div>
                  <div className="px-5 py-3 flex justify-between">
                    <span className="text-slate-700">(-) إجمالي المصروفات التشغيلية والإدارية</span>
                    <span className="font-mono tabular-nums text-rose-700 font-semibold">
                      ({pnl.operatingExpenses.toLocaleString('ar-EG')}) ج.م
                    </span>
                  </div>
                  <div className="px-5 py-4 flex justify-between bg-slate-900 text-white font-bold text-base">
                    <span>صافي الربح / الخسارة النهائي</span>
                    <span className="font-mono tabular-nums">
                      {pnl.netProfit.toLocaleString('ar-EG')} ج.م
                    </span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                <h2 className="text-base font-bold text-slate-900">توزيع المصروفات التشغيلية حسب البند</h2>
                {Object.keys(pnl.expenseByCategory).length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center">
                    لم يتم تسجيل أي مصروفات تشغيلية في الدفتر المالي حتى الآن.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {Object.entries(pnl.expenseByCategory).map(([cat, total]) => {
                      const pct = pnl.operatingExpenses > 0 ? Math.round((total / pnl.operatingExpenses) * 100) : 0;
                      return (
                        <div key={cat} className="space-y-1">
                          <div className="flex justify-between text-xs font-semibold">
                            <span className="text-slate-800">
                              {FINANCIAL_ENTRY_CATEGORY_LABELS[cat as FinancialEntryCategory] || cat}
                            </span>
                            <span className="font-mono tabular-nums text-slate-900">
                              {total.toLocaleString('ar-EG')} ج.م ({pct}%)
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className="h-full bg-rose-600 rounded-full"
                              style={{ width: `${Math.min(100, pct)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Tab 2: Financial Ledger (Expenses & Extra Revenues) */}
          {activeTab === 'ledger' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <form
                onSubmit={handleAddEntry}
                className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 space-y-3.5"
              >
                <h2 className="text-base font-bold text-slate-900">تسجيل قيد مالي (مصروف / إيراد)</h2>

                <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => {
                      setEntryType('expense');
                      setCategory('salaries');
                    }}
                    className={`py-2 rounded-lg ${
                      entryType === 'expense' ? 'bg-rose-700 text-white' : 'text-slate-700'
                    }`}
                  >
                    مصروف تشغيلي
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEntryType('revenue');
                      setCategory('commission_income');
                    }}
                    className={`py-2 rounded-lg ${
                      entryType === 'revenue' ? 'bg-emerald-700 text-white' : 'text-slate-700'
                    }`}
                  >
                    إيراد إضافي
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">البند</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as FinancialEntryCategory)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold"
                  >
                    {(entryType === 'expense' ? EXPENSE_CATEGORIES : REVENUE_CATEGORIES).map((c) => (
                      <option key={c} value={c}>
                        {FINANCIAL_ENTRY_CATEGORY_LABELS[c]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">البيان / الوصف</label>
                  <input
                    type="text"
                    required
                    maxLength={160}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="مثال: رواتب شهر نوفمبر / حملة إعلانات فيسبوك"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-xs"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">المبلغ (ج.م)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={amountEgp}
                      onChange={(e) => setAmountEgp(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-xs font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">التاريخ</label>
                    <input
                      type="date"
                      required
                      value={entryDate}
                      onChange={(e) => setEntryDate(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-xs font-mono tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ملاحظات محاسبية</label>
                  <textarea
                    rows={2}
                    maxLength={600}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingEntry}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-bold"
                >
                  {savingEntry ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                  <span>تسجيل في الدفتر المالي</span>
                </button>
              </form>

              <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-base font-bold text-slate-900">سجل الحركات والمصروفات المالية</h2>
                  <button
                    type="button"
                    onClick={handleExportLedgerCsv}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-800"
                  >
                    <Download className="w-4 h-4" />
                    <span>تصدير Excel / CSV</span>
                  </button>
                </div>

                {entries.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-8">
                    لا توجد قيود مسجلة في الدفتر المالي حتى الآن.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {entries.map((e) => (
                      <div key={e.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="text-sm font-bold text-slate-900">{e.title}</div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            <span className="font-mono tabular-nums">{e.entryDate}</span> ·{' '}
                            {FINANCIAL_ENTRY_CATEGORY_LABELS[e.category] || e.category} · بواسطة {e.recordedByName}
                          </div>
                          {e.notes && <div className="text-xs text-slate-600 mt-1">{e.notes}</div>}
                        </div>
                        <div className="flex items-center gap-3">
                          <span
                            className={`text-sm font-mono font-bold tabular-nums ${
                              e.entryType === 'expense' ? 'text-rose-700' : 'text-emerald-700'
                            }`}
                          >
                            {e.entryType === 'expense' ? '-' : '+'}
                            {e.amountEgp.toLocaleString('ar-EG')} ج.م
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteEntry(e.id)}
                            title="حذف القيد"
                            className="p-1.5 text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Tab 3: Merchant Settlements */}
          {activeTab === 'settlements' && (
            <MerchantSettlementsSection orders={orders} merchants={merchants} products={products} />
          )}

          {/* Tab 4: Company Payroll Collection */}
          {activeTab === 'payroll' && (
            <CompanyPayrollExportSection
              orders={orders}
              companyLimits={companyLimits}
              recorderUid={userUid}
            />
          )}

          {/* Tab 5: Wholesale Costs */}
          {activeTab === 'costs' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base font-bold text-slate-900">
                  إدارة أسعار الجملة وتكاليف المنتجات (حصرية للمدير المالي والمالك)
                </h2>
                <input
                  type="text"
                  value={costSearch}
                  onChange={(e) => setCostSearch(e.target.value)}
                  placeholder="بحث باسم المنتج..."
                  className="rounded-xl border border-slate-300 px-3.5 py-2 text-xs w-64"
                />
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2.5 px-3 font-semibold">المنتج</th>
                      <th className="py-2.5 px-3 font-semibold">سعر البيع</th>
                      <th className="py-2.5 px-3 font-semibold">سعر الجملة الحالي</th>
                      <th className="py-2.5 px-3 font-semibold">الهامش</th>
                      <th className="py-2.5 px-3 font-semibold">تحديث التكلفة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredProducts.map((p) => {
                      const currentCost = costsMap[p.id];
                      const margin =
                        typeof currentCost === 'number' ? p.basePrice - currentCost : null;
                      return (
                        <tr key={p.id} className="hover:bg-slate-50">
                          <td className="py-2.5 px-3 font-semibold text-slate-900">{p.name}</td>
                          <td className="py-2.5 px-3 font-mono tabular-nums">
                            {p.basePrice.toLocaleString('ar-EG')} ج.م
                          </td>
                          <td className="py-2.5 px-3 font-mono tabular-nums">
                            {typeof currentCost === 'number'
                              ? `${currentCost.toLocaleString('ar-EG')} ج.م`
                              : 'غير مسجل'}
                          </td>
                          <td
                            className={`py-2.5 px-3 font-mono font-bold tabular-nums ${
                              margin !== null && margin >= 0 ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {margin !== null ? `${margin.toLocaleString('ar-EG')} ج.م` : '—'}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-2">
                              <input
                                type="number"
                                step="0.5"
                                min="0"
                                value={
                                  costDrafts[p.id] ?? (typeof currentCost === 'number' ? String(currentCost) : '')
                                }
                                onChange={(e) =>
                                  setCostDrafts((prev) => ({ ...prev, [p.id]: e.target.value }))
                                }
                                placeholder="التكلفة"
                                className="w-24 rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono tabular-nums"
                              />
                              <button
                                type="button"
                                disabled={savingCostId === p.id}
                                onClick={() => handleSaveProductCost(p.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold"
                              >
                                <Save className="w-3.5 h-3.5" />
                                <span>حفظ</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {staffProfile && !isSiteOwner && (
        <StaffLeaveRequestModal
          userUid={userUid}
          userEmail={userEmail}
          userDisplayName={userDisplayName}
          staffProfile={staffProfile}
          open={leaveModalOpen}
          onClose={() => setLeaveModalOpen(false)}
        />
      )}
    </div>
  );
}
