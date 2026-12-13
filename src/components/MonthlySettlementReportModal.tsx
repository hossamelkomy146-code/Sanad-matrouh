import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  FileSpreadsheet,
  FileText,
  Printer,
  RefreshCw,
  X,
} from 'lucide-react';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  ApartmentBooking,
  CarIntercityRequest,
  CarSaleListing,
  CleaningRequest,
  CraftsmanRequest,
  ErrandDelivery,
  getEffectiveStaffRole,
  HomeCareRequest,
  LaundryRequest,
  MovingRequest,
  Order,
  RoadsideRequest,
  Supervisor,
  SupervisorScope,
  WaterTankerRequest,
} from '../types';
import { formatEGP } from '../utils/pricing';
import { downloadArabicCsv } from '../utils/exportUtils';

type SettlementServiceId =
  | 'store'
  | 'apartments'
  | 'cleaning'
  | 'laundry'
  | 'home_care'
  | 'water'
  | 'intercity'
  | 'roadside'
  | 'craftsman'
  | 'errands'
  | 'moving'
  | 'car_sales';

interface SettlementLineItem {
  id: string;
  serviceId: SettlementServiceId;
  serviceLabel: string;
  refNumber: string;
  title: string;
  dateIso: string;
  monthKey: string;
  status: string;
  isCompleted: boolean;
  grossEgp: number;
  providerNetEgp: number;
  appCommissionEgp: number;
  commissionLabel: string;
}

interface ServiceSettlementSummary {
  serviceId: SettlementServiceId;
  serviceLabel: string;
  commissionRuleLabel: string;
  totalCount: number;
  completedCount: number;
  grossEgp: number;
  providerNetEgp: number;
  appCommissionEgp: number;
}

interface MonthlySettlementReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  isSiteOwner: boolean;
  supervisorProfile?: Supervisor | null;
  operatorName: string;
  roleLabel: string;
}

const SERVICE_META: Record<
  SettlementServiceId,
  { labelAr: string; commissionRule: string; requiredScope: SupervisorScope }
> = {
  store: {
    labelAr: 'متجر سند والمطاعم',
    commissionRule: 'عمولة متجر 5%',
    requiredScope: 'store_ops',
  },
  apartments: {
    labelAr: 'سند شقق مصيفية وسنوية',
    commissionRule: '10% (5% مستأجر + 5% مؤجر)',
    requiredScope: 'sanad_apartments',
  },
  cleaning: {
    labelAr: 'سند تنظيف منازل وشقق',
    commissionRule: 'عمولة 10%',
    requiredScope: 'sanad_cleaning',
  },
  laundry: {
    labelAr: 'سند دراي كلين وسجاد',
    commissionRule: 'عمولة 10%',
    requiredScope: 'sanad_laundry',
  },
  home_care: {
    labelAr: 'سند العلاج المنزلي',
    commissionRule: 'عمولة 5%',
    requiredScope: 'sanad_home_care',
  },
  water: {
    labelAr: 'سند عربيات المياه',
    commissionRule: 'عمولة 8%',
    requiredScope: 'sanad_water',
  },
  intercity: {
    labelAr: 'سند كار — مشاوير المحافظات',
    commissionRule: 'عمولة 10%',
    requiredScope: 'sanad_car',
  },
  roadside: {
    labelAr: 'سند إنقاذ طريق وونش',
    commissionRule: 'عمولة 10%',
    requiredScope: 'sanad_roadside',
  },
  craftsman: {
    labelAr: 'سند صنايعي وصيانة',
    commissionRule: 'عمولة 10%',
    requiredScope: 'sanad_craftsman',
  },
  errands: {
    labelAr: 'سند وصلي طلب',
    commissionRule: 'عمولة 10%',
    requiredScope: 'sanad_delivery',
  },
  moving: {
    labelAr: 'سند نقل عفش',
    commissionRule: 'عمولة 10%',
    requiredScope: 'sanad_moving',
  },
  car_sales: {
    labelAr: 'سند بيع عربيتك',
    commissionRule: '3000 / 5000 ج.م',
    requiredScope: 'sanad_car_sales',
  },
};

const ALL_SERVICE_IDS: SettlementServiceId[] = [
  'apartments',
  'cleaning',
  'laundry',
  'home_care',
  'water',
  'store',
  'intercity',
  'roadside',
  'craftsman',
  'errands',
  'moving',
  'car_sales',
];

function extractDate(val: unknown): Date {
  if (!val) return new Date();
  if (typeof val === 'object' && val !== null && 'toDate' in val && typeof (val as { toDate: unknown }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate();
  }
  if (typeof val === 'object' && val !== null && 'seconds' in val && typeof (val as { seconds: unknown }).seconds === 'number') {
    return new Date((val as { seconds: number }).seconds * 1000);
  }
  if (typeof val === 'string') {
    const parsed = new Date(val);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date();
}

function toMonthKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getCurrentMonthKey(): string {
  return toMonthKey(new Date());
}

function getPreviousMonthKey(): string {
  const now = new Date();
  return toMonthKey(new Date(now.getFullYear(), now.getMonth() - 1, 1));
}

function formatArabicMonthLabel(monthKey: string): string {
  if (monthKey === 'all') return 'جميع الأشهر (تقرير تراكمي شامل)';
  const [yearStr, monthStr] = monthKey.split('-');
  const y = Number(yearStr);
  const m = Number(monthStr);
  if (!y || !m) return monthKey;
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      year: 'numeric',
      month: 'long',
    }).format(new Date(y, m - 1, 1));
  } catch {
    return monthKey;
  }
}

export function MonthlySettlementReportModal({
  isOpen,
  onClose,
  isSiteOwner,
  supervisorProfile = null,
  operatorName,
  roleLabel,
}: MonthlySettlementReportModalProps) {
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthKey());
  const [selectedService, setSelectedService] = useState<SettlementServiceId | 'all'>('all');
  const [completedOnly, setCompletedOnly] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [items, setItems] = useState<SettlementLineItem[]>([]);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<string>('');

  const allowedServiceIds = useMemo<SettlementServiceId[]>(() => {
    if (isSiteOwner) return ALL_SERVICE_IDS;
    const role = getEffectiveStaffRole(supervisorProfile);
    if (role === 'ceo' || role === 'cfo' || role === 'general') {
      return ALL_SERVICE_IDS;
    }
    const scopes = new Set<SupervisorScope>(supervisorProfile?.scopes || []);
    return ALL_SERVICE_IDS.filter((id) => scopes.has(SERVICE_META[id].requiredScope));
  }, [isSiteOwner, supervisorProfile]);

  const fetchSettlementData = useCallback(async () => {
    if (!isOpen || allowedServiceIds.length === 0) return;
    setLoading(true);
    const collected: SettlementLineItem[] = [];

    const safeGet = async <T,>(colName: string): Promise<Array<{ id: string } & T>> => {
      try {
        const snap = await getDocs(collection(db, colName));
        return snap.docs.map((d) => ({ id: d.id, ...(d.data() as T) }));
      } catch {
        return [];
      }
    };

    const tasks: Array<Promise<void>> = [];

    if (allowedServiceIds.includes('apartments')) {
      tasks.push(
        safeGet<Omit<ApartmentBooking, 'id'>>('apartmentBookings').then((rows) => {
          for (const bk of rows) {
            if (bk.status === 'cancelled') continue;
            const dt = extractDate(bk.createdAt);
            const gross = Number(bk.estimatedTotalEgp) || 0;
            const ownerNet = Number(bk.ownerNetPayoutEgp) || 0;
            const commission =
              Number(bk.totalAppFeeEgp) ||
              (Number(bk.renterFeeEgp) || 0) + (Number(bk.ownerFeeEgp) || 0);
            collected.push({
              id: `apt_${bk.id}`,
              serviceId: 'apartments',
              serviceLabel: SERVICE_META.apartments.labelAr,
              refNumber: bk.bookingNumber || bk.id.slice(0, 8),
              title: `${bk.apartmentTitle} (${bk.checkInDate})`,
              dateIso: toIsoDate(dt),
              monthKey: toMonthKey(dt),
              status: bk.status,
              isCompleted: bk.status === 'confirmed' || bk.status === 'completed',
              grossEgp: gross,
              providerNetEgp: ownerNet,
              appCommissionEgp: commission,
              commissionLabel: '10%',
            });
          }
        })
      );
    }

    if (allowedServiceIds.includes('cleaning')) {
      tasks.push(
        safeGet<Omit<CleaningRequest, 'id'>>('cleaningRequests').then((rows) => {
          for (const req of rows) {
            if (req.status === 'cancelled') continue;
            const dt = extractDate(req.createdAt);
            collected.push({
              id: `cln_${req.id}`,
              serviceId: 'cleaning',
              serviceLabel: SERVICE_META.cleaning.labelAr,
              refNumber: req.requestNumber || req.id.slice(0, 8),
              title: `${req.linkedApartmentTitle || req.cityArea} (${req.scheduledDate})`,
              dateIso: toIsoDate(dt),
              monthKey: toMonthKey(dt),
              status: req.status,
              isCompleted: req.status === 'completed',
              grossEgp: Number(req.customerTotalEgp) || 0,
              providerNetEgp: Number(req.providerNetPriceEgp) || 0,
              appCommissionEgp: Number(req.appFeeAmountEgp) || 0,
              commissionLabel: `${req.appFeePercent || 10}%`,
            });
          }
        })
      );
    }

    if (allowedServiceIds.includes('laundry')) {
      tasks.push(
        safeGet<Omit<LaundryRequest, 'id'>>('laundryRequests').then((rows) => {
          for (const req of rows) {
            if (req.status === 'cancelled') continue;
            const dt = extractDate(req.createdAt);
            const gross = Number(req.customerTotalEgp) || 0;
            const commission = Math.round(gross * 0.1);
            const providerNet = Math.max(0, gross - commission);
            collected.push({
              id: `lnd_${req.id}`,
              serviceId: 'laundry',
              serviceLabel: SERVICE_META.laundry.labelAr,
              refNumber: req.requestNumber || req.id.slice(0, 8),
              title: `${req.assignedProviderName ? `${req.assignedProviderName} · ` : ''}${req.cityArea} (${req.pickupDate})`,
              dateIso: toIsoDate(dt),
              monthKey: toMonthKey(dt),
              status: req.status,
              isCompleted: req.status === 'completed',
              grossEgp: gross,
              providerNetEgp: providerNet,
              appCommissionEgp: commission,
              commissionLabel: '10%',
            });
          }
        })
      );
    }

    if (allowedServiceIds.includes('home_care')) {
      tasks.push(
        safeGet<Omit<HomeCareRequest, 'id'>>('homeCareRequests').then((rows) => {
          for (const req of rows) {
            if (req.status === 'cancelled') continue;
            const dt = extractDate(req.createdAt);
            collected.push({
              id: `hc_${req.id}`,
              serviceId: 'home_care',
              serviceLabel: SERVICE_META.home_care.labelAr,
              refNumber: req.requestNumber || req.id.slice(0, 8),
              title: `${req.patientName} — ${req.cityArea}`,
              dateIso: toIsoDate(dt),
              monthKey: toMonthKey(dt),
              status: req.status,
              isCompleted: req.status === 'completed',
              grossEgp: Number(req.customerTotalEgp) || 0,
              providerNetEgp: Number(req.nurseNetPriceEgp) || 0,
              appCommissionEgp: Number(req.appFeeAmountEgp) || 0,
              commissionLabel: `${req.appFeePercent || 5}%`,
            });
          }
        })
      );
    }

    if (allowedServiceIds.includes('water')) {
      tasks.push(
        safeGet<Omit<WaterTankerRequest, 'id'>>('waterTankerRequests').then((rows) => {
          for (const req of rows) {
            if (req.status === 'cancelled') continue;
            const dt = extractDate(req.createdAt);
            collected.push({
              id: `wt_${req.id}`,
              serviceId: 'water',
              serviceLabel: SERVICE_META.water.labelAr,
              refNumber: req.requestNumber || req.id.slice(0, 8),
              title: `عربية ${req.capacityTons} طن — ${req.areaName || req.address}`,
              dateIso: toIsoDate(dt),
              monthKey: toMonthKey(dt),
              status: req.status,
              isCompleted: req.status === 'completed',
              grossEgp: Number(req.finalPriceEgp) || 0,
              providerNetEgp: Number(req.driverNetEgp) || 0,
              appCommissionEgp: Number(req.appFeeEgp) || 0,
              commissionLabel: `${req.appCommissionPercent || 8}%`,
            });
          }
        })
      );
    }

    if (allowedServiceIds.includes('store')) {
      tasks.push(
        safeGet<Omit<Order, 'id'>>('orders').then((rows) => {
          for (const ord of rows) {
            if (ord.status === 'cancelled') continue;
            const dt = extractDate(ord.createdAt);
            const gross = Number(ord.finalTotal) || 0;
            const commission =
              Number(ord.merchantAppProfitTotal) ||
              Math.round((Number(ord.baseTotal) || gross) * 0.05);
            const providerNet = Math.max(0, gross - commission);
            collected.push({
              id: `ord_${ord.id}`,
              serviceId: 'store',
              serviceLabel: SERVICE_META.store.labelAr,
              refNumber: ord.orderNumber || ord.id.slice(0, 8),
              title: `${ord.customerName} (${ord.items?.length || 1} أصناف)`,
              dateIso: toIsoDate(dt),
              monthKey: toMonthKey(dt),
              status: ord.status,
              isCompleted: ord.status === 'delivered',
              grossEgp: gross,
              providerNetEgp: providerNet,
              appCommissionEgp: commission,
              commissionLabel: '5%',
            });
          }
        })
      );
    }

    if (allowedServiceIds.includes('intercity')) {
      tasks.push(
        safeGet<Omit<CarIntercityRequest, 'id'>>('carIntercityRequests').then((rows) => {
          for (const req of rows) {
            if (req.status === 'cancelled') continue;
            const gross = Number(req.customerTotalEgp) || 0;
            if (gross <= 0) continue;
            const dt = extractDate(req.createdAt);
            collected.push({
              id: `car_${req.id}`,
              serviceId: 'intercity',
              serviceLabel: SERVICE_META.intercity.labelAr,
              refNumber: req.requestNumber || req.id.slice(0, 8),
              title: `${req.pickupLocation} ← ${req.destinationGovernorate}`,
              dateIso: toIsoDate(dt),
              monthKey: toMonthKey(dt),
              status: req.status,
              isCompleted: req.status === 'completed' || req.status === 'confirmed',
              grossEgp: gross,
              providerNetEgp: Number(req.driverNetPriceEgp) || 0,
              appCommissionEgp: Number(req.appFeeAmountEgp) || 0,
              commissionLabel: '10%',
            });
          }
        })
      );
    }

    if (allowedServiceIds.includes('roadside')) {
      tasks.push(
        safeGet<Omit<RoadsideRequest, 'id'>>('roadsideRequests').then((rows) => {
          for (const req of rows) {
            if (req.status === 'cancelled') continue;
            const gross = Number(req.customerTotalEgp) || 0;
            if (gross <= 0) continue;
            const dt = extractDate(req.createdAt);
            collected.push({
              id: `rd_${req.id}`,
              serviceId: 'roadside',
              serviceLabel: SERVICE_META.roadside.labelAr,
              refNumber: req.requestNumber || req.id.slice(0, 8),
              title: `${req.corridorLabel} — ${req.vehicleInfo}`,
              dateIso: toIsoDate(dt),
              monthKey: toMonthKey(dt),
              status: req.status,
              isCompleted: req.status === 'completed',
              grossEgp: gross,
              providerNetEgp: Number(req.providerNetPriceEgp) || 0,
              appCommissionEgp: Number(req.appFeeAmountEgp) || 0,
              commissionLabel: '10%',
            });
          }
        })
      );
    }

    if (allowedServiceIds.includes('craftsman')) {
      tasks.push(
        safeGet<Omit<CraftsmanRequest, 'id'>>('craftsmanRequests').then((rows) => {
          for (const req of rows) {
            if (req.status === 'cancelled') continue;
            const gross = Number(req.customerTotalEgp) || 0;
            if (gross <= 0) continue;
            const dt = extractDate(req.createdAt);
            collected.push({
              id: `cf_${req.id}`,
              serviceId: 'craftsman',
              serviceLabel: SERVICE_META.craftsman.labelAr,
              refNumber: req.requestNumber || req.id.slice(0, 8),
              title: `${req.areaLabel} — ${req.problemDescription.slice(0, 40)}`,
              dateIso: toIsoDate(dt),
              monthKey: toMonthKey(dt),
              status: req.status,
              isCompleted: req.status === 'completed',
              grossEgp: gross,
              providerNetEgp: Number(req.craftsmanNetPriceEgp) || 0,
              appCommissionEgp: Number(req.appFeeAmountEgp) || 0,
              commissionLabel: '10%',
            });
          }
        })
      );
    }

    if (allowedServiceIds.includes('errands')) {
      tasks.push(
        safeGet<Omit<ErrandDelivery, 'id'>>('errandDeliveries').then((rows) => {
          for (const req of rows) {
            if (req.status === 'cancelled') continue;
            const gross = Number(req.finalCustomerFee) || 0;
            if (gross <= 0) continue;
            const dt = extractDate(req.createdAt);
            collected.push({
              id: `er_${req.id}`,
              serviceId: 'errands',
              serviceLabel: SERVICE_META.errands.labelAr,
              refNumber: req.errandNumber || req.id.slice(0, 8),
              title: `${req.customerName} ← ${req.recipientName}`,
              dateIso: toIsoDate(dt),
              monthKey: toMonthKey(dt),
              status: req.status,
              isCompleted: req.status === 'delivered',
              grossEgp: gross,
              providerNetEgp: Number(req.deliveryFeeBase) || 0,
              appCommissionEgp: Number(req.appServiceFeeAmount) || 0,
              commissionLabel: '10%',
            });
          }
        })
      );
    }

    if (allowedServiceIds.includes('moving')) {
      tasks.push(
        safeGet<Omit<MovingRequest, 'id'>>('movingRequests').then((rows) => {
          for (const req of rows) {
            if (req.status === 'cancelled') continue;
            const gross = Number(req.finalPriceEgp) || Number(req.estimatedPriceEgp) || 0;
            if (gross <= 0) continue;
            const dt = extractDate(req.createdAt);
            const commission = Math.round(gross * 0.1);
            collected.push({
              id: `mv_${req.id}`,
              serviceId: 'moving',
              serviceLabel: SERVICE_META.moving.labelAr,
              refNumber: req.requestNumber || req.id.slice(0, 8),
              title: `${req.fromAddress.slice(0, 32)} ← ${req.toAddress.slice(0, 32)}`,
              dateIso: toIsoDate(dt),
              monthKey: toMonthKey(dt),
              status: req.status,
              isCompleted: req.status === 'completed',
              grossEgp: gross,
              providerNetEgp: Math.max(0, gross - commission),
              appCommissionEgp: commission,
              commissionLabel: '10%',
            });
          }
        })
      );
    }

    if (allowedServiceIds.includes('car_sales')) {
      tasks.push(
        safeGet<Omit<CarSaleListing, 'id'>>('carSaleListings').then((rows) => {
          for (const car of rows) {
            if (car.status !== 'sold') continue;
            const dt = extractDate(car.updatedAt || car.createdAt);
            const gross = Number(car.priceEgp) || 0;
            const commission = Number(car.commissionEgp) || (gross >= 1000000 ? 5000 : 3000);
            collected.push({
              id: `cs_${car.id}`,
              serviceId: 'car_sales',
              serviceLabel: SERVICE_META.car_sales.labelAr,
              refNumber: car.listingNumber || car.id.slice(0, 8),
              title: `${car.brand} ${car.model} (${car.year})`,
              dateIso: toIsoDate(dt),
              monthKey: toMonthKey(dt),
              status: 'sold',
              isCompleted: true,
              grossEgp: gross,
              providerNetEgp: Math.max(0, gross - commission),
              appCommissionEgp: commission,
              commissionLabel: `${commission} ج.م`,
            });
          }
        })
      );
    }

    await Promise.all(tasks);
    collected.sort((a, b) => b.dateIso.localeCompare(a.dateIso));
    setItems(collected);
    setLastRefreshedAt(
      new Intl.DateTimeFormat('ar-EG', {
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date())
    );
    setLoading(false);
  }, [isOpen, allowedServiceIds]);

  useEffect(() => {
    if (isOpen) {
      void fetchSettlementData();
    }
  }, [isOpen, fetchSettlementData]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (selectedMonth !== 'all' && item.monthKey !== selectedMonth) return false;
      if (selectedService !== 'all' && item.serviceId !== selectedService) return false;
      if (completedOnly && !item.isCompleted) return false;
      return true;
    });
  }, [items, selectedMonth, selectedService, completedOnly]);

  const perServiceSummary = useMemo<ServiceSettlementSummary[]>(() => {
    const visibleIds =
      selectedService === 'all' ? allowedServiceIds : [selectedService];
    return visibleIds.map((srvId) => {
      const rows = filteredItems.filter((i) => i.serviceId === srvId);
      return {
        serviceId: srvId,
        serviceLabel: SERVICE_META[srvId].labelAr,
        commissionRuleLabel: SERVICE_META[srvId].commissionRule,
        totalCount: rows.length,
        completedCount: rows.filter((r) => r.isCompleted).length,
        grossEgp: rows.reduce((s, r) => s + r.grossEgp, 0),
        providerNetEgp: rows.reduce((s, r) => s + r.providerNetEgp, 0),
        appCommissionEgp: rows.reduce((s, r) => s + r.appCommissionEgp, 0),
      };
    });
  }, [allowedServiceIds, filteredItems, selectedService]);

  const totals = useMemo(() => {
    return perServiceSummary.reduce(
      (acc, row) => ({
        totalCount: acc.totalCount + row.totalCount,
        completedCount: acc.completedCount + row.completedCount,
        grossEgp: acc.grossEgp + row.grossEgp,
        providerNetEgp: acc.providerNetEgp + row.providerNetEgp,
        appCommissionEgp: acc.appCommissionEgp + row.appCommissionEgp,
      }),
      { totalCount: 0, completedCount: 0, grossEgp: 0, providerNetEgp: 0, appCommissionEgp: 0 }
    );
  }, [perServiceSummary]);

  const handleExportCsv = () => {
    const headers = [
      'الخدمة',
      'رقم العملية / الحجز',
      'البيان',
      'التاريخ',
      'الحالة',
      'إجمالي قيمة التعامل (ج.م)',
      'صافي مستحقات الملاك والفرق (ج.م)',
      'عمولة التطبيق (ج.م)',
      'نسبة العمولة',
    ];
    const detailRows = filteredItems.map((item) => [
      item.serviceLabel,
      item.refNumber,
      item.title,
      item.dateIso,
      item.isCompleted ? 'مكتمل/مؤكد' : item.status,
      item.grossEgp,
      item.providerNetEgp,
      item.appCommissionEgp,
      item.commissionLabel,
    ]);
    const summaryDivider = ['', '', '', '', '', '', '', '', ''];
    const summaryHeader = [
      '--- ملخص التسوية حسب الخدمة ---',
      'عدد العمليات',
      'المكتملة/المؤكدة',
      'الفترة',
      'نظام العمولة',
      'إجمالي الحجوزات (ج.م)',
      'صافي المستحقات (ج.م)',
      'عمولة التطبيق (ج.م)',
      '',
    ];
    const summaryRows = perServiceSummary.map((s) => [
      s.serviceLabel,
      s.totalCount,
      s.completedCount,
      formatArabicMonthLabel(selectedMonth),
      s.commissionRuleLabel,
      s.grossEgp,
      s.providerNetEgp,
      s.appCommissionEgp,
      '',
    ]);
    const grandTotalRow = [
      'الإجمالي العام',
      totals.totalCount,
      totals.completedCount,
      formatArabicMonthLabel(selectedMonth),
      '',
      totals.grossEgp,
      totals.providerNetEgp,
      totals.appCommissionEgp,
      '',
    ];

    const periodTag = selectedMonth === 'all' ? 'all-time' : selectedMonth;
    const serviceTag = selectedService === 'all' ? 'all-services' : selectedService;
    downloadArabicCsv(
      `sanad-settlement-${periodTag}-${serviceTag}.csv`,
      headers,
      [...detailRows, summaryDivider, summaryHeader, ...summaryRows, grandTotalRow]
    );
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-start justify-center p-3 sm:p-5 overflow-y-auto"
      dir="rtl"
      onClick={onClose}
    >
      <div
        className="sanad-report-printable bg-white w-full max-w-6xl rounded-2xl border border-slate-200 my-2 sm:my-4 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Top Toolbar (Hidden on Print) */}
        <div className="no-print px-5 py-4 bg-[#13202C] text-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <FileText className="w-5 h-5 text-amber-300 shrink-0" />
            <div>
              <h2 className="font-display text-base font-extrabold">
                تقارير التسوية الشهرية القابلة للطباعة والتصدير
              </h2>
              <p className="text-[11px] text-slate-300">
                كشف حساب منظم بإجمالي الحجوزات، صافي مستحقات الملاك والفرق، وعمولات التطبيق لكل خدمة
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void fetchSettlementData()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>تحديث</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>تصدير Excel (CSV)</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>طباعة / حفظ PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              aria-label="إغلاق التقرير"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Filters Toolbar (Hidden on Print) */}
        <div className="no-print px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 bg-white border border-slate-300 rounded-lg px-2.5 py-1.5">
              <CalendarDays className="w-3.5 h-3.5 text-slate-500" />
              <input
                type="month"
                value={selectedMonth === 'all' ? getCurrentMonthKey() : selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value || getCurrentMonthKey())}
                className="text-xs font-bold text-[#13202C] focus:outline-none tabular-nums"
              />
            </div>

            <button
              type="button"
              onClick={() => setSelectedMonth(getCurrentMonthKey())}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                selectedMonth === getCurrentMonthKey()
                  ? 'bg-[#13202C] text-white border-[#13202C]'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
              }`}
            >
              الشهر الحالي
            </button>
            <button
              type="button"
              onClick={() => setSelectedMonth(getPreviousMonthKey())}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                selectedMonth === getPreviousMonthKey()
                  ? 'bg-[#13202C] text-white border-[#13202C]'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
              }`}
            >
              الشهر السابق
            </button>
            <button
              type="button"
              onClick={() => setSelectedMonth('all')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                selectedMonth === 'all'
                  ? 'bg-[#13202C] text-white border-[#13202C]'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
              }`}
            >
              كشف تراكمي (الكل)
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedService}
              onChange={(e) => setSelectedService(e.target.value as SettlementServiceId | 'all')}
              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-[#13202C]"
            >
              <option value="all">جميع الخدمات المصرح بها ({allowedServiceIds.length})</option>
              {allowedServiceIds.map((id) => (
                <option key={id} value={id}>
                  {SERVICE_META[id].labelAr}
                </option>
              ))}
            </select>

            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={completedOnly}
                onChange={(e) => setCompletedOnly(e.target.checked)}
                className="accent-[#0F766E]"
              />
              <span>المؤكدة / المكتملة فقط</span>
            </label>
          </div>
        </div>

        {/* Printable Statement Body */}
        <div className="p-5 sm:p-6 space-y-6">
          {/* Formal Statement Letterhead */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#13202C] pb-4">
            <div className="space-y-1">
              <div className="text-xs font-extrabold text-[#C86D24]">
                منصة سند للخدمات المتكاملة — مرسى مطروح
              </div>
              <h1 className="font-display text-xl sm:text-2xl font-black text-[#13202C]">
                كشف التسوية المالية الشهري — {formatArabicMonthLabel(selectedMonth)}
              </h1>
              <p className="text-xs text-slate-600">
                نطاق التقرير:{' '}
                <span className="font-bold text-[#13202C]">
                  {selectedService === 'all'
                    ? 'كشف موحّد لكل الخدمات'
                    : SERVICE_META[selectedService].labelAr}
                </span>
                {' · '}
                {completedOnly ? 'العمليات المؤكدة والمكتملة فقط' : 'جميع العمليات الفعّالة (باستثناء الملغي)'}
              </p>
            </div>
            <div className="text-left text-xs text-slate-600 space-y-0.5">
              <div>
                مُصدر الكشف: <span className="font-bold text-[#13202C]">{operatorName}</span> ({roleLabel})
              </div>
              <div className="tabular-nums">
                تاريخ الإصدار: {toIsoDate(new Date())} {lastRefreshedAt ? `· ${lastRefreshedAt}` : ''}
              </div>
            </div>
          </div>

          {/* Executive Financial KPI Summary */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-xl border border-slate-200 p-4 bg-slate-50/60">
              <div className="text-xs font-semibold text-slate-500">عدد الحجوزات والطلبات</div>
              <div className="mt-1.5 text-2xl font-black text-[#13202C] tabular-nums">
                {totals.totalCount.toLocaleString('ar-EG')}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                منها {totals.completedCount.toLocaleString('ar-EG')} مؤكد / مكتمل
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 p-4 bg-slate-50/60">
              <div className="text-xs font-semibold text-slate-500">إجمالي قيمة التعاملات</div>
              <div className="mt-1.5 text-2xl font-black text-[#13202C] tabular-nums">
                {formatEGP(totals.grossEgp)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">إجمالي المدفوع من العملاء</div>
            </div>

            <div className="rounded-xl border border-emerald-200 p-4 bg-emerald-50/50">
              <div className="text-xs font-semibold text-emerald-900">صافي مستحقات الملاك والفرق</div>
              <div className="mt-1.5 text-2xl font-black text-emerald-800 tabular-nums">
                {formatEGP(totals.providerNetEgp)}
              </div>
              <div className="text-[11px] text-emerald-800/80 mt-0.5">
                مستحقات الملاك، التمريض، التنظيف، الفنيين والسائقين
              </div>
            </div>

            <div className="rounded-xl border border-amber-200 p-4 bg-amber-50/60">
              <div className="text-xs font-semibold text-amber-900">إجمالي عمولات التطبيق</div>
              <div className="mt-1.5 text-2xl font-black text-[#9A4E12] tabular-nums">
                {formatEGP(totals.appCommissionEgp)}
              </div>
              <div className="text-[11px] text-amber-900/80 mt-0.5">
                صافي إيرادات منصة سند عن الفترة
              </div>
            </div>
          </div>

          {loading ? (
            <div className="rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
              جاري تجميع بيانات التسوية المالية من جميع الخدمات...
            </div>
          ) : (
            <>
              {/* Per-Service Settlement Table */}
              <div className="space-y-2.5">
                <h3 className="text-sm font-extrabold text-[#13202C]">
                  أولاً: ملخص التسوية الشهرية لكل خدمة على حدة
                </h3>
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-right border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 font-bold">
                        <th className="py-2.5 px-3">الخدمة</th>
                        <th className="py-2.5 px-3">نسبة العمولة</th>
                        <th className="py-2.5 px-3 text-center">إجمالي العمليات</th>
                        <th className="py-2.5 px-3 text-center">المؤكدة/المكتملة</th>
                        <th className="py-2.5 px-3">إجمالي الحجوزات</th>
                        <th className="py-2.5 px-3">صافي مستحقات الملاك والفرق</th>
                        <th className="py-2.5 px-3">عمولة التطبيق</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {perServiceSummary.map((row) => (
                        <tr
                          key={row.serviceId}
                          className={row.totalCount === 0 ? 'text-slate-400' : 'hover:bg-slate-50/70'}
                        >
                          <td className="py-2.5 px-3 font-bold text-[#13202C]">
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedService((prev) =>
                                  prev === row.serviceId ? 'all' : row.serviceId
                                )
                              }
                              className="hover:text-[#0369A1] text-right cursor-pointer"
                            >
                              {row.serviceLabel}
                            </button>
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">{row.commissionRuleLabel}</td>
                          <td className="py-2.5 px-3 text-center font-bold tabular-nums">
                            {row.totalCount}
                          </td>
                          <td className="py-2.5 px-3 text-center tabular-nums">
                            {row.completedCount}
                          </td>
                          <td className="py-2.5 px-3 font-bold text-[#13202C] tabular-nums">
                            {formatEGP(row.grossEgp)}
                          </td>
                          <td className="py-2.5 px-3 font-extrabold text-emerald-700 tabular-nums">
                            {formatEGP(row.providerNetEgp)}
                          </td>
                          <td className="py-2.5 px-3 font-extrabold text-[#9A4E12] tabular-nums">
                            {formatEGP(row.appCommissionEgp)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="bg-slate-100 border-t-2 border-slate-300 font-black text-[#13202C]">
                        <td className="py-3 px-3" colSpan={2}>
                          الإجمالي العام للفترة
                        </td>
                        <td className="py-3 px-3 text-center tabular-nums">{totals.totalCount}</td>
                        <td className="py-3 px-3 text-center tabular-nums">
                          {totals.completedCount}
                        </td>
                        <td className="py-3 px-3 tabular-nums">{formatEGP(totals.grossEgp)}</td>
                        <td className="py-3 px-3 text-emerald-800 tabular-nums">
                          {formatEGP(totals.providerNetEgp)}
                        </td>
                        <td className="py-3 px-3 text-[#9A4E12] tabular-nums">
                          {formatEGP(totals.appCommissionEgp)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              {/* Detailed Ledger Table */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-[#13202C]">
                    ثانياً: البيان التفصيلي للعمليات ({filteredItems.length})
                  </h3>
                  {filteredItems.length > 60 && (
                    <span className="text-[11px] text-slate-500 no-print">
                      يُعرض أحدث 60 عملية هنا — وتُصدر جميع العمليات في ملف Excel (CSV)
                    </span>
                  )}
                </div>

                {filteredItems.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                    لا توجد عمليات مطابقة للفترة أو الخدمة المختارة. يمكنك التبديل إلى «كشف تراكمي (الكل)» لمراجعة جميع الفترات.
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full text-right border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                          <th className="py-2 px-3">التاريخ</th>
                          <th className="py-2 px-3">الخدمة</th>
                          <th className="py-2 px-3">المرجع</th>
                          <th className="py-2 px-3">البيان</th>
                          <th className="py-2 px-3">الإجمالي</th>
                          <th className="py-2 px-3">صافي المالك/الفريق</th>
                          <th className="py-2 px-3">عمولة سند</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredItems.slice(0, 60).map((item) => (
                          <tr key={item.id}>
                            <td className="py-2 px-3 tabular-nums text-slate-600 whitespace-nowrap">
                              {item.dateIso}
                            </td>
                            <td className="py-2 px-3 font-semibold text-[#13202C] whitespace-nowrap">
                              {item.serviceLabel}
                            </td>
                            <td className="py-2 px-3 font-mono-nums text-slate-700 whitespace-nowrap">
                              #{item.refNumber}
                            </td>
                            <td className="py-2 px-3 text-slate-700 max-w-[240px] truncate">
                              {item.title}
                            </td>
                            <td className="py-2 px-3 font-bold tabular-nums whitespace-nowrap">
                              {formatEGP(item.grossEgp)}
                            </td>
                            <td className="py-2 px-3 font-bold text-emerald-700 tabular-nums whitespace-nowrap">
                              {formatEGP(item.providerNetEgp)}
                            </td>
                            <td className="py-2 px-3 font-bold text-[#9A4E12] tabular-nums whitespace-nowrap">
                              {formatEGP(item.appCommissionEgp)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Signature Footer for Printed Statement */}
              <div className="pt-6 border-t border-slate-200 grid grid-cols-3 gap-4 text-center text-xs text-slate-600">
                <div>
                  <div className="font-bold text-[#13202C]">إعداد / مشرف الخدمة</div>
                  <div className="mt-5 border-b border-dashed border-slate-300 mx-4" />
                </div>
                <div>
                  <div className="font-bold text-[#13202C]">المراجعة المالية</div>
                  <div className="mt-5 border-b border-dashed border-slate-300 mx-4" />
                </div>
                <div>
                  <div className="font-bold text-[#13202C]">اعتماد إدارة منصة سند</div>
                  <div className="mt-5 border-b border-dashed border-slate-300 mx-4" />
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
