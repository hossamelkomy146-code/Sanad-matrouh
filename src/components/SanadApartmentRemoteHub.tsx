import React, { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  Building2,
  CalendarDays,
  Camera,
  CheckCircle2,
  Droplets,
  FileText,
  Home,
  Image as ImageIcon,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  APARTMENT_BOOKING_STATUS_META,
  APARTMENT_LISTING_STATUS_META,
  ApartmentBookingSummary,
  ApartmentCalendarBlock,
  ApartmentListing,
  CLEANING_PACKAGES_META,
  CLEANING_STATUS_META,
  CleaningRequest,
  CRAFTSMAN_STATUS_META,
  CRAFTSMAN_TRADE_META,
  CraftsmanRequest,
  WATER_TANKER_CAPACITY_META,
  WATER_TANKER_STATUS_META,
  WaterTankerRequest,
} from '../types';
import { formatEGP } from '../utils/pricing';
import {
  ApartmentAvailabilityCalendar,
  hasDateRangeOverlap,
} from './ApartmentAvailabilityCalendar';
import {
  ApartmentBookingReceiptModal,
  PrintableApartmentReceiptData,
} from './ApartmentBookingReceiptModal';
import type { PrelinkedCleaningApartment } from './SanadCleaningView';

interface SanadApartmentRemoteHubProps {
  userSignedIn: boolean;
  userUid: string | null;
  myListings: ApartmentListing[];
  onRequireAuth: () => void;
  onAddApartment: () => void;
  onBookCleaningForApartment?: (apartment: PrelinkedCleaningApartment) => void;
  onNavigateToService?: (page: 'sanad_craftsman' | 'sanad_water') => void;
}

function toMs(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'object' && val !== null && 'toMillis' in val && typeof (val as { toMillis: unknown }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  if (typeof val === 'object' && val !== null && 'seconds' in val && typeof (val as { seconds: unknown }).seconds === 'number') {
    return (val as { seconds: number }).seconds * 1000;
  }
  return 0;
}

function formatShortDate(val: unknown): string {
  const ms = toMs(val);
  if (!ms) return '—';
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(new Date(ms));
  } catch {
    return '—';
  }
}

export function SanadApartmentRemoteHub({
  userSignedIn,
  userUid,
  myListings,
  onRequireAuth,
  onAddApartment,
  onBookCleaningForApartment,
  onNavigateToService,
}: SanadApartmentRemoteHubProps) {
  const [selectedApartmentId, setSelectedApartmentId] = useState<string>('all');
  const [ownerBookings, setOwnerBookings] = useState<ApartmentBookingSummary[]>([]);
  const [cleaningRequests, setCleaningRequests] = useState<CleaningRequest[]>([]);
  const [craftsmanRequests, setCraftsmanRequests] = useState<CraftsmanRequest[]>([]);
  const [waterRequests, setWaterRequests] = useState<WaterTankerRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState<{
    url: string;
    caption: string;
    requestNumber: string;
  } | null>(null);
  const [receiptData, setReceiptData] = useState<PrintableApartmentReceiptData | null>(null);
  const [calendarBlocks, setCalendarBlocks] = useState<ApartmentCalendarBlock[]>([]);
  const [blockStartDate, setBlockStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [blockEndDate, setBlockEndDate] = useState(() =>
    new Date(Date.now() + 86400000 * 2).toISOString().slice(0, 10)
  );
  const [blockingDates, setBlockingDates] = useState(false);
  const [calendarFeedback, setCalendarFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!userSignedIn || !userUid) {
      setOwnerBookings([]);
      setCleaningRequests([]);
      setCraftsmanRequests([]);
      setWaterRequests([]);
      return;
    }

    setLoading(true);
    let settledCount = 0;
    const markSettled = () => {
      settledCount += 1;
      if (settledCount >= 4) setLoading(false);
    };

    const unsubBookings = onSnapshot(
      query(collection(db, 'apartmentBookingSummaries'), where('ownerId', '==', userUid)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ApartmentBookingSummary, 'id'>) }))
          .sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt));
        setOwnerBookings(list);
        markSettled();
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'apartmentBookingSummaries');
        markSettled();
      }
    );

    const unsubCleaning = onSnapshot(
      query(collection(db, 'cleaningRequests'), where('customerId', '==', userUid)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CleaningRequest, 'id'>) }))
          .sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt));
        setCleaningRequests(list);
        markSettled();
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'cleaningRequests');
        markSettled();
      }
    );

    const unsubCraftsman = onSnapshot(
      query(collection(db, 'craftsmanRequests'), where('customerId', '==', userUid)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CraftsmanRequest, 'id'>) }))
          .sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt));
        setCraftsmanRequests(list);
        markSettled();
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'craftsmanRequests');
        markSettled();
      }
    );

    const unsubWater = onSnapshot(
      query(collection(db, 'waterTankerRequests'), where('customerId', '==', userUid)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<WaterTankerRequest, 'id'>) }))
          .sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt));
        setWaterRequests(list);
        markSettled();
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'waterTankerRequests');
        markSettled();
      }
    );

    return () => {
      unsubBookings();
      unsubCleaning();
      unsubCraftsman();
      unsubWater();
    };
  }, [userSignedIn, userUid]);

  const selectedApt = useMemo(
    () =>
      selectedApartmentId === 'all'
        ? null
        : myListings.find((a) => a.id === selectedApartmentId) || null,
    [myListings, selectedApartmentId]
  );

  const filteredBookings = useMemo(
    () =>
      selectedApt
        ? ownerBookings.filter((b) => b.listingId === selectedApt.id)
        : ownerBookings,
    [ownerBookings, selectedApt]
  );

  const filteredCleaning = useMemo(() => {
    if (!selectedApt) return cleaningRequests;
    return cleaningRequests.filter(
      (c) => c.linkedApartmentId === selectedApt.id || (!c.linkedApartmentId && c.cityArea === selectedApt.cityArea)
    );
  }, [cleaningRequests, selectedApt]);

  const handoverPhotos = useMemo(() => {
    const gallery: Array<{
      url: string;
      requestNumber: string;
      apartmentTitle: string;
      dateLabel: string;
      packageTitle: string;
    }> = [];
    for (const req of filteredCleaning) {
      const pkg = CLEANING_PACKAGES_META.find((p) => p.id === req.packageType)?.titleAr || 'تنظيف شقة';
      const photos = Array.isArray(req.completionPhotoUrls) ? req.completionPhotoUrls : [];
      for (const url of photos) {
        gallery.push({
          url,
          requestNumber: req.requestNumber,
          apartmentTitle: req.linkedApartmentTitle || req.cityArea,
          dateLabel: req.scheduledDate || formatShortDate(req.updatedAt),
          packageTitle: pkg,
        });
      }
    }
    return gallery;
  }, [filteredCleaning]);

  const filteredCraftsman = useMemo(() => {
    if (!selectedApt) return craftsmanRequests;
    const areaLower = selectedApt.cityArea.toLowerCase();
    const matched = craftsmanRequests.filter(
      (r) =>
        (r.areaLabel || '').toLowerCase().includes(areaLower) ||
        (r.detailedAddress || '').toLowerCase().includes(areaLower)
    );
    return matched.length > 0 ? matched : craftsmanRequests;
  }, [craftsmanRequests, selectedApt]);

  const filteredWater = useMemo(() => {
    if (!selectedApt) return waterRequests;
    const areaLower = selectedApt.cityArea.toLowerCase();
    const matched = waterRequests.filter(
      (r) =>
        (r.areaName || '').toLowerCase().includes(areaLower) ||
        (r.address || '').toLowerCase().includes(areaLower)
    );
    return matched.length > 0 ? matched : waterRequests;
  }, [waterRequests, selectedApt]);

  const kpis = useMemo(() => {
    const confirmedBookings = filteredBookings.filter(
      (b) => b.status === 'confirmed' || b.status === 'completed'
    );
    const netPayoutTotal = confirmedBookings.reduce(
      (sum, b) => sum + (Number(b.ownerNetPayoutEgp) || 0),
      0
    );
    const activeOpsCount =
      filteredCleaning.filter((c) => c.status !== 'completed' && c.status !== 'cancelled').length +
      filteredCraftsman.filter((c) => c.status !== 'completed' && c.status !== 'cancelled').length +
      filteredWater.filter((w) => w.status !== 'completed' && w.status !== 'cancelled').length;
    return {
      totalBookings: filteredBookings.length,
      confirmedCount: confirmedBookings.length,
      netPayoutTotal,
      handoverPhotosCount: handoverPhotos.length,
      activeOpsCount,
    };
  }, [filteredBookings, filteredCleaning, filteredCraftsman, filteredWater, handoverPhotos.length]);

  const activeUnitForCta = selectedApt || myListings[0] || null;

  useEffect(() => {
    if (!activeUnitForCta) {
      setCalendarBlocks([]);
      return;
    }
    const q = query(
      collection(db, 'apartmentCalendarBlocks'),
      where('listingId', '==', activeUnitForCta.id)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ApartmentCalendarBlock, 'id'>) }))
          .filter((b) => b.status !== 'cancelled')
          .sort((a, b) => a.checkInDate.localeCompare(b.checkInDate));
        setCalendarBlocks(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'apartmentCalendarBlocks');
      }
    );
    return () => unsub();
  }, [activeUnitForCta]);

  const handleAddOwnerBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeUnitForCta || !userUid) return;
    setCalendarFeedback(null);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(blockStartDate) || !/^\d{4}-\d{2}-\d{2}$/.test(blockEndDate)) {
      setCalendarFeedback({ type: 'error', text: 'يرجى تحديد تاريخ بداية ونهاية الإغلاق.' });
      return;
    }
    if (blockEndDate <= blockStartDate) {
      setCalendarFeedback({
        type: 'error',
        text: 'تاريخ نهاية الإغلاق يجب أن يكون بعد تاريخ البداية بيوم واحد على الأقل.',
      });
      return;
    }
    if (hasDateRangeOverlap(blockStartDate, blockEndDate, calendarBlocks)) {
      setCalendarFeedback({
        type: 'error',
        text: 'الفترة المختارة تتداخل مع حجز قائم أو فترة مغلقة مسبقاً.',
      });
      return;
    }
    setBlockingDates(true);
    try {
      await addDoc(collection(db, 'apartmentCalendarBlocks'), {
        listingId: activeUnitForCta.id,
        bookingId: '',
        ownerId: userUid,
        renterId: '',
        checkInDate: blockStartDate,
        checkOutDate: blockEndDate,
        status: 'blocked_by_owner',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setCalendarFeedback({
        type: 'success',
        text: `تم إغلاق التواريخ من ${blockStartDate} إلى ${blockEndDate} بنجاح ولن تظهر متاحة للحجز.`,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'apartmentCalendarBlocks');
      setCalendarFeedback({
        type: 'error',
        text: 'تعذر إغلاق التواريخ حالياً. يرجى المحاولة مجدداً.',
      });
    } finally {
      setBlockingDates(false);
    }
  };

  const handleRemoveOwnerBlock = async (blockId: string) => {
    try {
      await deleteDoc(doc(db, 'apartmentCalendarBlocks', blockId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `apartmentCalendarBlocks/${blockId}`);
    }
  };

  if (!userSignedIn || !userUid) {
    return (
      <section className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4">
        <div className="w-12 h-12 rounded-xl bg-sky-50 border border-sky-200 text-[#0369A1] mx-auto flex items-center justify-center">
          <Building2 className="w-6 h-6" />
        </div>
        <div className="space-y-1.5 max-w-md mx-auto">
          <h2 className="text-lg font-extrabold text-[#13202C]">
            ملف إدارة الشقة عن بُعد للملاك غير المقيمين في مطروح
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            سجّل الدخول لمتابعة حجوزات شقتك، طلبات التنظيف وصور توثيق الاستلام، الصيانة، وعربيات المياه من أي محافظة في مكان واحد.
          </p>
        </div>
        <button
          type="button"
          onClick={onRequireAuth}
          className="px-5 py-2.5 rounded-xl bg-[#0369A1] hover:bg-[#075985] text-white text-xs font-extrabold cursor-pointer"
        >
          تسجيل الدخول لفتح ملف إدارتك
        </button>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Unit Selector */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-bold text-[#0369A1]">
              ملف المالك الموحّد · متابعة الشقة من أي محافظة
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-[#13202C]">
              إدارة الشقة عن بُعد (حجوزات · تنظيف · صيانة · مياه · صور استلام)
            </h2>
            <p className="text-xs text-slate-500">
              تابع جاهزية وحدتك في مرسى مطروح لحظة بلحظة عبر مشرف سند دون الحاجة للتواجد الشخصي.
            </p>
          </div>

          {/* Quick Service Actions for the Selected Unit */}
          <div className="flex flex-wrap items-center gap-2">
            {onBookCleaningForApartment && activeUnitForCta && (
              <button
                type="button"
                onClick={() =>
                  onBookCleaningForApartment({
                    id: activeUnitForCta.id,
                    title: activeUnitForCta.title,
                    cityArea: activeUnitForCta.cityArea,
                    bedrooms: activeUnitForCta.bedrooms,
                    areaSqm: activeUnitForCta.areaSqm,
                  })
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>طلب تنظيف وتجهيز</span>
              </button>
            )}
            {onNavigateToService && (
              <>
                <button
                  type="button"
                  onClick={() => onNavigateToService('sanad_craftsman')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white hover:bg-slate-50 text-[#13202C] border border-slate-300 text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  <Wrench className="w-3.5 h-3.5 text-amber-600" />
                  <span>طلب صيانة (صنايعي)</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateToService('sanad_water')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white hover:bg-slate-50 text-[#13202C] border border-slate-300 text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  <Droplets className="w-3.5 h-3.5 text-sky-600" />
                  <span>طلب عربية مياه</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Owned Apartments Selector Strip */}
        {myListings.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-600">
              لم تقم بإضافة شقة خاصة بك حتى الآن. أضف شقتك لتفعيل ربط الحجوزات وملف المتابعة عن بُعد.
            </div>
            <button
              type="button"
              onClick={onAddApartment}
              className="px-4 py-2 rounded-lg bg-[#0369A1] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              إضافة شقتي الآن
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setSelectedApartmentId('all')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                selectedApartmentId === 'all'
                  ? 'bg-[#13202C] text-white border-[#13202C]'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
              }`}
            >
              جميع وحداتي ({myListings.length})
            </button>
            {myListings.map((apt) => {
              const stMeta = APARTMENT_LISTING_STATUS_META[apt.status];
              const active = selectedApartmentId === apt.id;
              return (
                <button
                  key={apt.id}
                  type="button"
                  onClick={() => setSelectedApartmentId(apt.id)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold border transition-colors cursor-pointer flex items-center gap-2 ${
                    active
                      ? 'bg-sky-50 text-[#0369A1] border-[#0369A1]'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <Home className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate max-w-[180px]">{apt.title}</span>
                  <span className={`text-[10px] ${stMeta.textClass}`}>· {stMeta.labelAr}</span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500 font-semibold">حجوزات الشقة</div>
          <div className="mt-1.5 text-2xl font-extrabold text-[#13202C] tabular-nums">
            {kpis.totalBookings}
          </div>
          <div className="text-[11px] text-emerald-700 mt-0.5 tabular-nums">
            {kpis.confirmedCount} حجز مؤكد عبر المشرف
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500 font-semibold">صافي مستحقاتك المؤكدة</div>
          <div className="mt-1.5 text-2xl font-extrabold text-emerald-700 tabular-nums">
            {formatEGP(kpis.netPayoutTotal)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            بعد خصم عمولة الوساطة تلقائياً
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500 font-semibold">صور توثيق الجاهزية</div>
          <div className="mt-1.5 text-2xl font-extrabold text-[#0369A1] tabular-nums">
            {kpis.handoverPhotosCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            صور ما بعد التنظيف والاستلام
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500 font-semibold">طلبات تشغيل جارية</div>
          <div className="mt-1.5 text-2xl font-extrabold text-amber-700 tabular-nums">
            {kpis.activeOpsCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            تنظيف · صيانة · عربيات مياه
          </div>
        </div>
      </section>

      {loading && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 text-center text-xs text-slate-500">
          جاري مزامنة ملف إدارة الشقة عن بُعد...
        </div>
      )}

      {/* Handover & Readiness Photos Gallery */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Camera className="w-4 h-4 text-[#0F766E]" />
            <h3 className="text-sm sm:text-base font-extrabold text-[#13202C]">
              معرض صور الاستلام وتوثيق جاهزية الشقة ({handoverPhotos.length})
            </h3>
          </div>
          <span className="text-[11px] text-slate-500">
            يلتقطها فريق سند تنظيف فور تجهيز الشقة بين النزلاء
          </span>
        </div>

        {handoverPhotos.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center space-y-2">
            <ImageIcon className="w-7 h-7 text-slate-300 mx-auto" />
            <p className="text-xs text-slate-500">
              لا توجد صور استلام موثّقة حتى الآن. عند طلب باقة «تجهيز الشقق بين النزلاء» عبر سند تنظيف، ستظهر صور الجاهزية هنا تلقائياً.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {handoverPhotos.map((photo, idx) => (
              <button
                key={`${photo.requestNumber}-${idx}`}
                type="button"
                onClick={() =>
                  setLightboxPhoto({
                    url: photo.url,
                    caption: `${photo.apartmentTitle} — ${photo.packageTitle} (${photo.dateLabel})`,
                    requestNumber: photo.requestNumber,
                  })
                }
                className="group text-right rounded-xl overflow-hidden border border-slate-200 hover:border-[#0F766E] transition-colors bg-slate-50 cursor-pointer"
              >
                <div className="aspect-[4/3] overflow-hidden bg-slate-100">
                  <img
                    src={photo.url}
                    alt={`توثيق استلام ${photo.apartmentTitle}`}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="p-2.5 space-y-0.5">
                  <div className="text-xs font-bold text-[#13202C] truncate">
                    {photo.apartmentTitle}
                  </div>
                  <div className="text-[11px] text-slate-500 tabular-nums">
                    #{photo.requestNumber} · {photo.dateLabel}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Main Two-Column Grid: Bookings + Cleaning / Maintenance / Water */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Column 1: Apartment Bookings (PII-Free Owner Schedule) */}
        <section className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-[#0369A1]" />
              <h3 className="text-sm sm:text-base font-extrabold text-[#13202C]">
                سجل حجوزات شقتك ({filteredBookings.length})
              </h3>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 font-semibold">
              <ShieldCheck className="w-3.5 h-3.5" />
              وساطة محمية عبر المشرف
            </span>
          </div>

          {filteredBookings.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              لا توجد حجوزات مسجّلة على هذه الوحدة حتى الآن.
            </p>
          ) : (
            <div className="space-y-3">
              {filteredBookings.map((bk) => {
                const stMeta = APARTMENT_BOOKING_STATUS_META[bk.status];
                const periodLabel =
                  bk.bookingType === 'daily'
                    ? `${bk.durationCount} يوم`
                    : bk.bookingType === 'monthly'
                      ? `${bk.durationCount} شهر`
                      : `${bk.durationCount} سنة`;
                return (
                  <article
                    key={bk.id}
                    className="rounded-xl border border-slate-200 p-3.5 space-y-2 bg-slate-50/40"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-extrabold text-[#13202C] flex items-center gap-2">
                        <span className="font-mono-nums">#{bk.bookingNumber}</span>
                        <span aria-hidden="true">·</span>
                        <span>{bk.apartmentTitle}</span>
                      </div>
                      <span className={`text-xs font-bold ${stMeta.textClass}`}>
                        {stMeta.labelAr}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] text-slate-600">
                      <div>
                        الفترة:{' '}
                        <span className="font-bold text-[#13202C] tabular-nums">
                          {bk.checkInDate} ← {bk.checkOutDate}
                        </span>
                      </div>
                      <div>
                        المدة والنزلاء:{' '}
                        <span className="font-bold text-[#13202C] tabular-nums">
                          {periodLabel} · {bk.guestsCount} أفراد
                        </span>
                      </div>
                      <div>
                        صافي مستحقاتك:{' '}
                        <span className="font-extrabold text-emerald-700 tabular-nums">
                          {formatEGP(bk.ownerNetPayoutEgp)}
                        </span>
                      </div>
                    </div>

                    {bk.supervisorNote && (
                      <div className="text-[11px] text-slate-700 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5">
                        ملاحظة المشرف: {bk.supervisorNote}
                      </div>
                    )}

                    <div className="pt-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() =>
                          setReceiptData({
                            bookingNumber: bk.bookingNumber,
                            listingNumber: bk.listingNumber,
                            apartmentTitle: bk.apartmentTitle,
                            cityArea: bk.cityArea,
                            bookingType: bk.bookingType,
                            checkInDate: bk.checkInDate,
                            checkOutDate: bk.checkOutDate,
                            durationCount: bk.durationCount,
                            guestsCount: bk.guestsCount,
                            status: bk.status,
                            partyLabel: bk.renterDisplayLabel || 'مستأجر موثّق عبر سند',
                            partyRoleTitle: 'بيانات المستأجر (محمية)',
                            amountLabel: 'صافي مستحق المالك',
                            amountEgp: bk.ownerNetPayoutEgp,
                            supervisorNote: bk.supervisorNote,
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-sky-50 border border-slate-200 hover:border-sky-300 text-[11px] font-extrabold text-[#0369A1] cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>إيصال الحجز الرقمي</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Column 2: Cleaning, Maintenance (Craftsman) & Water Tankers */}
        <div className="lg:col-span-6 space-y-5">
          {/* Cleaning Requests */}
          <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#0F766E]" />
                <h3 className="text-sm font-extrabold text-[#13202C]">
                  طلبات تنظيف وتجهيز الشقة ({filteredCleaning.length})
                </h3>
              </div>
              {onBookCleaningForApartment && activeUnitForCta && (
                <button
                  type="button"
                  onClick={() =>
                    onBookCleaningForApartment({
                      id: activeUnitForCta.id,
                      title: activeUnitForCta.title,
                      cityArea: activeUnitForCta.cityArea,
                      bedrooms: activeUnitForCta.bedrooms,
                      areaSqm: activeUnitForCta.areaSqm,
                    })
                  }
                  className="text-xs font-bold text-[#0F766E] hover:underline cursor-pointer"
                >
                  + طلب تنظيف جديد
                </button>
              )}
            </div>

            {filteredCleaning.length === 0 ? (
              <p className="text-xs text-slate-500 py-3 text-center">
                لا توجد طلبات تنظيف مرتبطة حتى الآن.
              </p>
            ) : (
              <div className="space-y-2.5">
                {filteredCleaning.slice(0, 6).map((req) => {
                  const st = CLEANING_STATUS_META[req.status];
                  const pkg = CLEANING_PACKAGES_META.find((p) => p.id === req.packageType)?.titleAr || 'تنظيف';
                  return (
                    <div
                      key={req.id}
                      className="rounded-xl border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="font-bold text-[#13202C] truncate">
                          #{req.requestNumber} · {pkg}
                        </div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          {req.scheduledDate} {req.scheduledTime} · {req.linkedApartmentTitle || req.cityArea}
                          {req.completionPhotoUrls?.length > 0 && (
                            <span className="text-[#0F766E] font-bold">
                              {' '}· {req.completionPhotoUrls.length} صور استلام
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="text-left shrink-0">
                        <div className={`font-bold ${st.textClass}`}>{st.labelAr}</div>
                        <div className="text-[11px] font-extrabold text-[#13202C] tabular-nums">
                          {formatEGP(req.customerTotalEgp)}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Craftsman Maintenance Requests */}
          <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Wrench className="w-4 h-4 text-amber-600" />
                <h3 className="text-sm font-extrabold text-[#13202C]">
                  طلبات الصيانة والإصلاح — سند صنايعي ({filteredCraftsman.length})
                </h3>
              </div>
              {onNavigateToService && (
                <button
                  type="button"
                  onClick={() => onNavigateToService('sanad_craftsman')}
                  className="text-xs font-bold text-[#C86D24] hover:underline cursor-pointer"
                >
                  + طلب صنايعي
                </button>
              )}
            </div>

            {filteredCraftsman.length === 0 ? (
              <p className="text-xs text-slate-500 py-3 text-center">
                لا توجد طلبات صيانة مسجلة حالياً.
              </p>
            ) : (
              <div className="space-y-2.5">
                {filteredCraftsman.slice(0, 5).map((req) => {
                  const st = CRAFTSMAN_STATUS_META[req.status];
                  const trade = CRAFTSMAN_TRADE_META[req.trade]?.label || req.trade;
                  return (
                    <div
                      key={req.id}
                      className="rounded-xl border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="font-bold text-[#13202C] truncate">
                          #{req.requestNumber} · {trade}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate max-w-xs">
                          {req.problemDescription}
                        </div>
                      </div>
                      <div className="text-left shrink-0">
                        <div className="font-bold text-slate-700">{st?.label || req.status}</div>
                        {req.customerTotalEgp > 0 && (
                          <div className="text-[11px] font-extrabold text-[#13202C] tabular-nums">
                            {formatEGP(req.customerTotalEgp)}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Water Tanker Requests */}
          <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Droplets className="w-4 h-4 text-sky-600" />
                <h3 className="text-sm font-extrabold text-[#13202C]">
                  طلبات عربيات المياه ({filteredWater.length})
                </h3>
              </div>
              {onNavigateToService && (
                <button
                  type="button"
                  onClick={() => onNavigateToService('sanad_water')}
                  className="text-xs font-bold text-[#0369A1] hover:underline cursor-pointer"
                >
                  + طلب عربية مياه
                </button>
              )}
            </div>

            {filteredWater.length === 0 ? (
              <p className="text-xs text-slate-500 py-3 text-center">
                لا توجد طلبات عربيات مياه مسجلة حالياً.
              </p>
            ) : (
              <div className="space-y-2.5">
                {filteredWater.slice(0, 5).map((req) => {
                  const st = WATER_TANKER_STATUS_META[req.status];
                  const cap = WATER_TANKER_CAPACITY_META[req.capacityTons]?.ar || `${req.capacityTons} طن`;
                  return (
                    <div
                      key={req.id}
                      className="rounded-xl border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="font-bold text-[#13202C] truncate">
                          #{req.requestNumber} · عربية مياه {cap}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate max-w-xs">
                          {req.areaName || req.address} · {formatShortDate(req.createdAt)}
                        </div>
                      </div>
                      <div className="text-left shrink-0">
                        <div className="font-bold text-sky-800">{st?.labelAr || req.status}</div>
                        <div className="text-[11px] font-extrabold text-[#13202C] tabular-nums">
                          {formatEGP(req.finalPriceEgp)}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Owner Visual Availability Calendar & Manual Date Blocking */}
      {activeUnitForCta && (
        <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-[#0369A1]" />
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-[#13202C]">
                  تقويم التوافر البصري وإغلاق الأيام — {activeUnitForCta.title}
                </h3>
                <p className="text-[11px] text-slate-500">
                  تظهر الأيام المحجوزة تلقائياً، ويمكنك إغلاق أي فترة للاستخدام الشخصي أو الصيانة لمنع تضارب الحجوزات.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7">
              <ApartmentAvailabilityCalendar
                blocks={calendarBlocks}
                selectedCheckIn={blockStartDate}
                selectedCheckOut={blockEndDate}
                onSelectDate={(iso) => {
                  setBlockStartDate(iso);
                  const next = new Date(iso + 'T00:00:00');
                  next.setDate(next.getDate() + 2);
                  setBlockEndDate(next.toISOString().slice(0, 10));
                }}
              />
            </div>

            <div className="lg:col-span-5 space-y-4">
              <form
                onSubmit={handleAddOwnerBlock}
                className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3"
              >
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#13202C]">
                  <Ban className="w-4 h-4 text-slate-600" />
                  <span>إغلاق تواريخ (استخدام شخصي / صيانة)</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">من تاريخ</label>
                    <input
                      type="date"
                      required
                      min={new Date().toISOString().slice(0, 10)}
                      value={blockStartDate}
                      onChange={(e) => setBlockStartDate(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">إلى تاريخ</label>
                    <input
                      type="date"
                      required
                      min={blockStartDate}
                      value={blockEndDate}
                      onChange={(e) => setBlockEndDate(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono-nums"
                    />
                  </div>
                </div>
                {calendarFeedback && (
                  <div
                    className={`rounded-lg px-3 py-2 text-[11px] font-bold border ${
                      calendarFeedback.type === 'success'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-rose-50 border-rose-200 text-rose-900'
                    }`}
                  >
                    {calendarFeedback.text}
                  </div>
                )}
                <button
                  type="submit"
                  disabled={blockingDates}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#13202C] hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{blockingDates ? 'جاري الإغلاق...' : 'إغلاق هذه الفترة في التقويم'}</span>
                </button>
              </form>

              <div className="space-y-2">
                <div className="text-xs font-extrabold text-[#13202C]">
                  الفترات المغلقة يدوياً بواسطتك (
                  {calendarBlocks.filter((b) => b.status === 'blocked_by_owner').length})
                </div>
                {calendarBlocks.filter((b) => b.status === 'blocked_by_owner').length === 0 ? (
                  <p className="text-[11px] text-slate-500">
                    لا توجد فترات مغلقة يدوياً لهذه الوحدة حالياً.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {calendarBlocks
                      .filter((b) => b.status === 'blocked_by_owner')
                      .map((blk) => (
                        <div
                          key={blk.id}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                        >
                          <span className="font-mono-nums font-bold text-slate-700">
                            {blk.checkInDate} ← {blk.checkOutDate}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveOwnerBlock(blk.id)}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>إعادة إتاحة</span>
                          </button>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Printable Digital Booking Receipt Modal */}
      {receiptData && (
        <ApartmentBookingReceiptModal
          receipt={receiptData}
          onClose={() => setReceiptData(null)}
        />
      )}

      {/* Photo Lightbox Modal */}
      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-4"
          onClick={() => setLightboxPhoto(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-3xl w-full overflow-hidden border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-200">
              <div className="flex items-center gap-2 text-xs font-bold text-[#13202C]">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{lightboxPhoto.caption}</span>
                <span className="font-mono-nums text-slate-500">#{lightboxPhoto.requestNumber}</span>
              </div>
              <button
                type="button"
                onClick={() => setLightboxPhoto(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
                aria-label="إغلاق الصورة"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-slate-900 flex items-center justify-center max-h-[75vh]">
              <img
                src={lightboxPhoto.url}
                alt={lightboxPhoto.caption}
                className="max-h-[75vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
