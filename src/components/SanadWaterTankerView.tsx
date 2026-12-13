import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bell,
  BellOff,
  BellRing,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  Crosshair,
  Droplets,
  ExternalLink,
  Loader2,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Radio,
  Save,
  Send,
  ShieldCheck,
  Star,
  Truck,
  XCircle,
} from 'lucide-react';
import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { triggerHaptic } from '../utils/appExperience';
import { formatCoordinatesAr, haversineDistanceKm } from '../utils/matrouhGeo';
import {
  getNotificationPermissionState,
  requestMobileNotificationPermission,
} from '../utils/mobileNotifications';
import { useLanguage } from '../i18n/LanguageContext';
import {
  DEFAULT_WATER_TANKER_PROXIMITY_METERS,
  formatProximityDistanceAr,
  OCCASION_DELIVERY_SLOT_LABELS,
  OccasionDeliverySlot,
  PaymentMethod,
  UserProfile,
  WATER_TANKER_APP_COMMISSION_PERCENT,
  WATER_TANKER_CAPACITIES,
  WATER_TANKER_CAPACITY_META,
  WATER_TANKER_PROXIMITY_OPTIONS,
  WATER_TANKER_STATUS_META,
  WATER_TANKER_TYPE_LABELS,
  WaterTankerCapacity,
  WaterTankerDriver,
  WaterTankerPricingConfig,
  WaterTankerRequest,
  WaterTankerRequestStatus,
  WaterTankerUrgency,
  WaterTankerWaterType,
} from '../types';
import {
  buildGoogleMapsLink,
  calculateWaterTankerCommission,
  DEFAULT_WATER_TANKER_PRICING,
  getPriceForCapacity,
  MATROUH_WATER_AREAS,
  WATER_TANKER_SPOTLIGHT_CARDS,
  WATER_TANKER_VISUALS,
} from '../data/waterTankerData';
import { ServicePaymentSelector } from './ServicePaymentSelector';
import { ServicePaymentStatusBadge } from './ServicePaymentStatusBadge';
import {
  DEFAULT_SERVICE_TRANSFER_DRAFT,
  ServiceTransferDraft,
  finalizeServicePaymentAfterBooking,
} from '../utils/servicePayments';
import { WaterTankerDriverPortalPanel } from './WaterTankerDriverPortalPanel';
import { LiveVehicleTrackerMap, type LiveVehicleEta } from './LiveVehicleTrackerMap';

function getTsMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts) {
    const fn = (ts as { toMillis?: () => number }).toMillis;
    if (typeof fn === 'function') return fn();
  }
  return 0;
}

export type SanadWaterTab = 'book' | 'my_requests' | 'driver_portal' | 'supervisor';

interface SanadWaterTankerViewProps {
  userUid: string | null;
  isVerifiedUser: boolean;
  isVerifiedEmployee: boolean;
  isSupervisor: boolean;
  userDisplayName: string | null;
  userProfile: UserProfile | null;
  initialTab?: SanadWaterTab;
  onRequestAuth: () => void;
  onBackToStore: () => void;
}

const SLOT_OPTIONS: OccasionDeliverySlot[] = ['morning', 'afternoon', 'evening', 'night'];

function toMs(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts) {
    const fn = (ts as { toMillis?: () => number }).toMillis;
    if (typeof fn === 'function') return fn();
  }
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    const sec = (ts as { seconds?: number }).seconds;
    if (typeof sec === 'number') return sec * 1000;
  }
  return 0;
}

function normalizeWhatsAppPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('20')) return digits;
  if (digits.startsWith('0')) return `2${digits}`;
  return `20${digits}`;
}

export function SanadWaterTankerView({
  userUid,
  isVerifiedUser,
  isVerifiedEmployee,
  isSupervisor,
  userDisplayName,
  userProfile,
  initialTab = 'book',
  onRequestAuth,
  onBackToStore,
}: SanadWaterTankerViewProps) {
  const { isEn } = useLanguage();
  const formRef = useRef<HTMLDivElement>(null);

  const [activeTab, setActiveTab] = useState<SanadWaterTab>(initialTab);
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // Live Supervisor-Managed Dynamic Pricing Table (5 / 10 / 20 / 25 Tons)
  const [pricingConfig, setPricingConfig] = useState<WaterTankerPricingConfig>(
    DEFAULT_WATER_TANKER_PRICING
  );
  const [price5Input, setPrice5Input] = useState('0');
  const [price10Input, setPrice10Input] = useState('0');
  const [price20Input, setPrice20Input] = useState('0');
  const [price25Input, setPrice25Input] = useState('0');
  const [priceNoteInput, setPriceNoteInput] = useState(DEFAULT_WATER_TANKER_PRICING.priceNote);
  const [savingPricing, setSavingPricing] = useState(false);

  // Driver & Requests Firestore Streams
  const [myDriverProfile, setMyDriverProfile] = useState<WaterTankerDriver | null>(null);
  const [allDrivers, setAllDrivers] = useState<WaterTankerDriver[]>([]);
  const [myRequests, setMyRequests] = useState<WaterTankerRequest[]>([]);
  const [dispatchedRequests, setDispatchedRequests] = useState<WaterTankerRequest[]>([]);
  const [myAssignedRequests, setMyAssignedRequests] = useState<WaterTankerRequest[]>([]);
  const [supervisorRequests, setSupervisorRequests] = useState<WaterTankerRequest[]>([]);

  // Customer Order Form State
  const [capacityTons, setCapacityTons] = useState<WaterTankerCapacity>(10);
  const [waterType, setWaterType] = useState<WaterTankerWaterType>('sweet_drinking');
  const [deliveryUrgency, setDeliveryUrgency] = useState<WaterTankerUrgency>('asap');
  const [preferredDate, setPreferredDate] = useState(() => {
    const d = new Date();
    return d.toISOString().slice(0, 10);
  });
  const [preferredSlot, setPreferredSlot] = useState<OccasionDeliverySlot>('morning');
  const [areaName, setAreaName] = useState<string>(MATROUH_WATER_AREAS[0]);
  const [address, setAddress] = useState('');
  const [locationLat, setLocationLat] = useState<number>(0);
  const [locationLng, setLocationLng] = useState<number>(0);
  const [locationLink, setLocationLink] = useState('');
  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsError, setGpsError] = useState('');
  const [tankNotes, setTankNotes] = useState('');
  const [customerName, setCustomerName] = useState(userProfile?.fullName || userDisplayName || '');
  const [customerPhone, setCustomerPhone] = useState(userProfile?.phone || '');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [transferDraft, setTransferDraft] = useState<ServiceTransferDraft>(
    DEFAULT_SERVICE_TRANSFER_DRAFT
  );
  const [proximityAlertMeters, setProximityAlertMeters] = useState<number>(
    DEFAULT_WATER_TANKER_PROXIMITY_METERS
  );
  const [notifPermState, setNotifPermState] = useState(() => getNotificationPermissionState());
  const [savingProximityId, setSavingProximityId] = useState<string | null>(null);
  const [toggledTrackMaps, setToggledTrackMaps] = useState<Record<string, boolean>>({});
  const [liveEtasByReqId, setLiveEtasByReqId] = useState<Record<string, LiveVehicleEta | null>>({});
  const [submittingOrder, setSubmittingOrder] = useState(false);

  // Ratings & Supervisor Dispatch State
  const [ratingTargetId, setRatingTargetId] = useState<string | null>(null);
  const [ratingStars, setRatingStars] = useState(5);
  const [ratingNote, setRatingNote] = useState('');
  const [busyRequestId, setBusyRequestId] = useState<string | null>(null);
  const [supFilter, setSupFilter] = useState<'all' | 'pending' | 'dispatched' | 'active' | 'done'>(
    'all'
  );
  const [supPriceDrafts, setSupPriceDrafts] = useState<Record<string, string>>({});
  const [supTargetDriverDrafts, setSupTargetDriverDrafts] = useState<Record<string, string>>({});
  const [supNoteDrafts, setSupNoteDrafts] = useState<Record<string, string>>({});

  // Visual fallback tracking
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [bannerMsg, setBannerMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  useEffect(() => {
    if (userProfile?.fullName && !customerName) setCustomerName(userProfile.fullName);
    if (userProfile?.phone && !customerPhone) setCustomerPhone(userProfile.phone);
  }, [userProfile, customerName, customerPhone]);

  // 1. Live Pricing Listener (Public)
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'waterTankerPricing', 'current'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as WaterTankerPricingConfig;
          setPricingConfig(data);
          setPrice5Input(String(data.price5TonEgp ?? 0));
          setPrice10Input(String(data.price10TonEgp ?? 0));
          setPrice20Input(String(data.price20TonEgp ?? 0));
          setPrice25Input(String(data.price25TonEgp ?? 0));
          setPriceNoteInput(data.priceNote || '');
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, 'waterTankerPricing/current')
    );
    return () => unsub();
  }, []);

  // 2. Own Driver Profile Listener
  useEffect(() => {
    if (!userUid || !isVerifiedUser) {
      setMyDriverProfile(null);
      return;
    }
    const unsub = onSnapshot(
      doc(db, 'waterTankerDrivers', userUid),
      (snap) => {
        if (snap.exists()) {
          setMyDriverProfile({
            id: snap.id,
            ...(snap.data() as Omit<WaterTankerDriver, 'id'>),
          });
        } else {
          setMyDriverProfile(null);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `waterTankerDrivers/${userUid}`)
    );
    return () => unsub();
  }, [userUid, isVerifiedUser]);

  // 3. Supervisor All Drivers Listener
  useEffect(() => {
    if (!isSupervisor) {
      setAllDrivers([]);
      return;
    }
    const unsub = onSnapshot(
      collection(db, 'waterTankerDrivers'),
      (snap) => {
        const list: WaterTankerDriver[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<WaterTankerDriver, 'id'>) }))
          .sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt));
        setAllDrivers(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'waterTankerDrivers')
    );
    return () => unsub();
  }, [isSupervisor]);

  // 4. Customer Own Water Tanker Requests
  useEffect(() => {
    if (!userUid || !isVerifiedUser) {
      setMyRequests([]);
      return;
    }
    const q = query(collection(db, 'waterTankerRequests'), where('customerId', '==', userUid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: WaterTankerRequest[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<WaterTankerRequest, 'id'>) }))
          .sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt));
        setMyRequests(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'waterTankerRequests')
    );
    return () => unsub();
  }, [userUid, isVerifiedUser]);

  // 5. Approved Driver Dispatched Pool & Assigned Orders
  const isApprovedActiveDriver =
    Boolean(myDriverProfile) &&
    myDriverProfile?.status === 'approved' &&
    myDriverProfile?.active === true;

  useEffect(() => {
    if (!userUid || !isVerifiedUser || !isApprovedActiveDriver) {
      setDispatchedRequests([]);
      setMyAssignedRequests([]);
      return;
    }
    const qBroadcast = query(
      collection(db, 'waterTankerRequests'),
      where('status', '==', 'dispatched_to_drivers'),
      where('targetDriverUid', '==', '')
    );
    const qTargeted = query(
      collection(db, 'waterTankerRequests'),
      where('status', '==', 'dispatched_to_drivers'),
      where('targetDriverUid', '==', userUid)
    );
    const qAssigned = query(
      collection(db, 'waterTankerRequests'),
      where('assignedDriverUid', '==', userUid)
    );

    let broadcastList: WaterTankerRequest[] = [];
    let targetedList: WaterTankerRequest[] = [];

    const mergeDispatched = () => {
      const map = new Map<string, WaterTankerRequest>();
      [...targetedList, ...broadcastList].forEach((r) => map.set(r.id, r));
      setDispatchedRequests(
        Array.from(map.values()).sort((a, b) => toMs(b.updatedAt) - toMs(a.updatedAt))
      );
    };

    const unsub1 = onSnapshot(
      qBroadcast,
      (snap) => {
        broadcastList = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<WaterTankerRequest, 'id'>),
        }));
        mergeDispatched();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'waterTankerRequests')
    );

    const unsub2 = onSnapshot(
      qTargeted,
      (snap) => {
        targetedList = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<WaterTankerRequest, 'id'>),
        }));
        mergeDispatched();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'waterTankerRequests')
    );

    const unsub3 = onSnapshot(
      qAssigned,
      (snap) => {
        const list: WaterTankerRequest[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<WaterTankerRequest, 'id'>) }))
          .sort((a, b) => toMs(b.updatedAt) - toMs(a.updatedAt));
        setMyAssignedRequests(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'waterTankerRequests')
    );

    return () => {
      unsub1();
      unsub2();
      unsub3();
    };
  }, [userUid, isVerifiedUser, isApprovedActiveDriver]);

  // 6. Supervisor All Water Tanker Requests
  useEffect(() => {
    if (!isSupervisor) {
      setSupervisorRequests([]);
      return;
    }
    const unsub = onSnapshot(
      collection(db, 'waterTankerRequests'),
      (snap) => {
        const list: WaterTankerRequest[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<WaterTankerRequest, 'id'>) }))
          .sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt));
        setSupervisorRequests(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'waterTankerRequests')
    );
    return () => unsub();
  }, [isSupervisor]);

  const currentCapacityPrice = useMemo(
    () => getPriceForCapacity(pricingConfig, capacityTons),
    [pricingConfig, capacityTons]
  );

  const availableApprovedDrivers = useMemo(
    () => allDrivers.filter((d) => d.status === 'approved' && d.active && d.available),
    [allDrivers]
  );

  const pendingSupCount = useMemo(
    () => supervisorRequests.filter((r) => r.status === 'pending_supervisor').length,
    [supervisorRequests]
  );

  const eligibleDriverJobsCount = useMemo(() => {
    if (!myDriverProfile || !isApprovedActiveDriver) return 0;
    return dispatchedRequests.filter(
      (r) =>
        r.status === 'dispatched_to_drivers' &&
        r.assignedDriverUid === '' &&
        myDriverProfile.capacities.includes(r.capacityTons)
    ).length;
  }, [dispatchedRequests, isApprovedActiveDriver, myDriverProfile]);

  const filteredSupervisorRequests = useMemo(() => {
    return supervisorRequests.filter((r) => {
      if (supFilter === 'pending') return r.status === 'pending_supervisor';
      if (supFilter === 'dispatched') return r.status === 'dispatched_to_drivers';
      if (supFilter === 'active')
        return r.status === 'driver_accepted' || r.status === 'on_the_way';
      if (supFilter === 'done') return r.status === 'completed' || r.status === 'cancelled';
      return true;
    });
  }, [supervisorRequests, supFilter]);

  const handleLocateGps = () => {
    setGpsError('');
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setGpsError('المتصفح الحالي لا يدعم تحديد الموقع تلقائياً — يمكنك لصق رابط خرائط جوجل.');
      return;
    }
    setLocatingGps(true);
    triggerHaptic('light');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setLocationLat(lat);
        setLocationLng(lng);
        setLocationLink(buildGoogleMapsLink(lat, lng));
        setLocatingGps(false);
        setBannerMsg({
          type: 'success',
          text: 'تم التقاط موقعك الحالي (GPS) بنجاح — سيصل سائق عربية المياه إليك مباشرة على اللوكيشن.',
        });
      },
      () => {
        setLocatingGps(false);
        setGpsError(
          'تعذر تحديد الموقع تلقائياً. يرجى السماح بصلاحية الموقع (GPS) أو لصق رابط موقعك من خرائط جوجل.'
        );
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 }
    );
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userUid || !isVerifiedUser) {
      onRequestAuth();
      return;
    }

    const cleanName = customerName.trim().slice(0, 120);
    const cleanPhone = customerPhone.trim().slice(0, 25);
    const cleanArea = areaName.trim().slice(0, 120);
    const cleanAddress = address.trim().slice(0, 260);
    const cleanNotes = tankNotes.trim().slice(0, 400);
    const cleanLink = locationLink.trim().slice(0, 300);

    if (cleanName.length < 2) {
      setBannerMsg({ type: 'error', text: 'يرجى كتابة الاسم الكامل.' });
      return;
    }
    if (cleanPhone.length < 8) {
      setBannerMsg({ type: 'error', text: 'يرجى كتابة رقم موبايل صحيح للتواصل عند وصول العربية.' });
      return;
    }
    if (cleanAddress.length < 4) {
      setBannerMsg({ type: 'error', text: 'يرجى كتابة العنوان بالتفصيل (الشارع / العمارة / علامة مميزة).' });
      return;
    }
    if (
      (paymentMethod === 'salary' || paymentMethod === 'installment3') &&
      !isVerifiedEmployee &&
      !isSupervisor
    ) {
      setBannerMsg({
        type: 'error',
        text: 'الدفع بخصم الراتب أو التقسيط متاح فقط للموظفين الموثقين في متجر سند. اختر الدفع كاش أو إنستا باي أو فيزا.',
      });
      return;
    }

    setSubmittingOrder(true);
    setBannerMsg(null);
    triggerHaptic('medium');

    try {
      const reqId = `wtr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const reqNum = `WTR-${Math.floor(10000 + Math.random() * 89999)}`;
      const companyName =
        paymentMethod === 'salary' || paymentMethod === 'installment3'
          ? (userProfile?.companyName || '').trim().slice(0, 140)
          : '';

      await setDoc(doc(db, 'waterTankerRequests', reqId), {
        requestNumber: reqNum,
        customerId: userUid,
        customerName: cleanName,
        customerPhone: cleanPhone,
        companyName,
        capacityTons,
        waterType,
        deliveryUrgency,
        preferredDate: deliveryUrgency === 'scheduled' ? preferredDate : '',
        preferredSlot: deliveryUrgency === 'scheduled' ? preferredSlot : '',
        areaName: cleanArea,
        address: cleanAddress,
        locationLat: Number.isFinite(locationLat) ? locationLat : 0,
        locationLng: Number.isFinite(locationLng) ? locationLng : 0,
        locationLink: cleanLink || buildGoogleMapsLink(locationLat, locationLng),
        tankNotes: cleanNotes,
        paymentMethod,
        quotedBasePriceEgp: currentCapacityPrice,
        finalPriceEgp: 0,
        appCommissionPercent: WATER_TANKER_APP_COMMISSION_PERCENT,
        appFeeEgp: 0,
        driverNetEgp: 0,
        targetDriverUid: '',
        assignedDriverUid: '',
        assignedDriverName: '',
        assignedDriverPhone: '',
        assignedTruckPlate: '',
        supervisorNote: '',
        handledByName: '',
        status: 'pending_supervisor',
        customerRating: 0,
        customerRatingNote: '',
        proximityAlertMeters: Math.max(0, Math.min(5000, Math.round(proximityAlertMeters))),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const payOutcome = await finalizeServicePaymentAfterBooking({
        serviceType: 'water_tanker',
        requestId: reqId,
        requestNumber: reqNum,
        customerId: userUid,
        customerName: cleanName,
        customerPhone: cleanPhone,
        customerEmail: userProfile?.email || '',
        customerAddress: `${cleanArea} - ${cleanAddress}`.slice(0, 240),
        paymentMethod,
        amountEgp: currentCapacityPrice,
        transferDraft,
      }).catch(() => ({} as { noticeAr?: string }));

      setAddress('');
      setTankNotes('');
      setTransferDraft(DEFAULT_SERVICE_TRANSFER_DRAFT);
      setBannerMsg({
        type: 'success',
        text: `تم إرسال طلب عربية المياه (${capacityTons} طن — #${reqNum}) للمشرف فوراً!${
          payOutcome.noticeAr
            ? ` ${payOutcome.noticeAr}`
            : ' سيصلك تنبيه بمجرد قبول أقرب عربية متاحة وتأكيد التكلفة النهائية.'
        }`,
      });
      setActiveTab('my_requests');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'waterTankerRequests');
      setBannerMsg({
        type: 'error',
        text: 'تعذر إرسال الطلب الآن. يرجى التأكد من البيانات والمحاولة مرة أخرى.',
      });
    } finally {
      setSubmittingOrder(false);
    }
  };

  const handleSaveSupervisorPricing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSupervisor) return;
    setSavingPricing(true);
    setBannerMsg(null);
    triggerHaptic('medium');
    try {
      const p5 = Math.max(0, Math.min(50000, Math.round(Number(price5Input) || 0)));
      const p10 = Math.max(0, Math.min(50000, Math.round(Number(price10Input) || 0)));
      const p20 = Math.max(0, Math.min(50000, Math.round(Number(price20Input) || 0)));
      const p25 = Math.max(0, Math.min(50000, Math.round(Number(price25Input) || 0)));
      await setDoc(doc(db, 'waterTankerPricing', 'current'), {
        price5TonEgp: p5,
        price10TonEgp: p10,
        price20TonEgp: p20,
        price25TonEgp: p25,
        appCommissionPercent: WATER_TANKER_APP_COMMISSION_PERCENT,
        priceNote: priceNoteInput.trim().slice(0, 300),
        updatedByName: (userDisplayName || 'المشرف').slice(0, 120),
        updatedAt: serverTimestamp(),
      });
      setBannerMsg({
        type: 'success',
        text: 'تم حفظ وتحديث أسعار عربيات المياه (5 / 10 / 20 / 25 طن) فوراً لجميع العملاء والمشرفين.',
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'waterTankerPricing/current');
      setBannerMsg({ type: 'error', text: 'تعذر حفظ جدول الأسعار حالياً.' });
    } finally {
      setSavingPricing(false);
    }
  };

  const handleSupervisorDispatch = async (req: WaterTankerRequest) => {
    if (!isSupervisor) return;
    const rawPriceStr =
      supPriceDrafts[req.id] ??
      String(req.finalPriceEgp || getPriceForCapacity(pricingConfig, req.capacityTons) || '');
    const parsedPrice = Math.round(Number(rawPriceStr) || 0);
    if (parsedPrice <= 0 || parsedPrice > 50000) {
      setBannerMsg({
        type: 'error',
        text: `يرجى كتابة السعر النهائي الصحيح للطلب #${req.requestNumber} قبل إرساله لأصحاب العربيات.`,
      });
      return;
    }

    const { finalPriceEgp, appCommissionPercent, appFeeEgp, driverNetEgp } =
      calculateWaterTankerCommission(parsedPrice);
    const targetUid = (supTargetDriverDrafts[req.id] ?? '').trim();
    const note = (supNoteDrafts[req.id] ?? req.supervisorNote ?? '').trim().slice(0, 300);

    setBusyRequestId(req.id);
    setBannerMsg(null);
    triggerHaptic('medium');
    try {
      await updateDoc(doc(db, 'waterTankerRequests', req.id), {
        finalPriceEgp,
        appCommissionPercent,
        appFeeEgp,
        driverNetEgp,
        targetDriverUid: targetUid,
        supervisorNote: note,
        handledByName: (userDisplayName || 'المشرف').slice(0, 120),
        status: 'dispatched_to_drivers',
        updatedAt: serverTimestamp(),
      });
      setBannerMsg({
        type: 'success',
        text: `تم اعتماد سعر الطلب #${req.requestNumber} (${finalPriceEgp.toLocaleString('ar-EG')} ج.م · عمولة سند 8% = ${appFeeEgp} ج.م · صافي السائق = ${driverNetEgp} ج.م) وإرساله لأصحاب عربيات المياه للقبول.`,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `waterTankerRequests/${req.id}`);
      setBannerMsg({ type: 'error', text: 'تعذر إرسال الطلب لأصحاب العربيات حالياً.' });
    } finally {
      setBusyRequestId(null);
    }
  };

  const handleSupervisorUpdateStatus = async (
    req: WaterTankerRequest,
    status: WaterTankerRequestStatus
  ) => {
    if (!isSupervisor) return;
    setBusyRequestId(req.id);
    try {
      await updateDoc(doc(db, 'waterTankerRequests', req.id), {
        status,
        handledByName: (userDisplayName || 'المشرف').slice(0, 120),
        updatedAt: serverTimestamp(),
      });
      setBannerMsg({ type: 'success', text: `تم تحديث حالة الطلب #${req.requestNumber}.` });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `waterTankerRequests/${req.id}`);
      setBannerMsg({ type: 'error', text: 'تعذر تحديث حالة الطلب.' });
    } finally {
      setBusyRequestId(null);
    }
  };

  const handleCustomerCancel = async (req: WaterTankerRequest) => {
    setBusyRequestId(req.id);
    try {
      await updateDoc(doc(db, 'waterTankerRequests', req.id), {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
      setBannerMsg({ type: 'success', text: `تم إلغاء الطلب #${req.requestNumber}.` });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `waterTankerRequests/${req.id}`);
      setBannerMsg({ type: 'error', text: 'تعذر إلغاء الطلب الآن.' });
    } finally {
      setBusyRequestId(null);
    }
  };

  const handleUpdateProximityAlertMeters = async (req: WaterTankerRequest, meters: number) => {
    const cleanMeters = Math.max(0, Math.min(5000, Math.round(meters)));
    setSavingProximityId(req.id);
    triggerHaptic('light');
    try {
      await updateDoc(doc(db, 'waterTankerRequests', req.id), {
        proximityAlertMeters: cleanMeters,
        updatedAt: serverTimestamp(),
      });
      setBannerMsg({
        type: 'success',
        text:
          cleanMeters > 0
            ? `تم ضبط تنبيه الاقتراب للطلب #${req.requestNumber} عند مسافة ${formatProximityDistanceAr(cleanMeters)} من موقعك.`
            : `تم إيقاف تنبيه الاقتراب التلقائي للطلب #${req.requestNumber}.`,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `waterTankerRequests/${req.id}`);
      setBannerMsg({ type: 'error', text: 'تعذر تحديث مسافة التنبيه الآن.' });
    } finally {
      setSavingProximityId(null);
    }
  };

  const handleEnableDeviceNotifications = async () => {
    triggerHaptic('light');
    const res = await requestMobileNotificationPermission();
    setNotifPermState(res.permission);
    if (res.granted) {
      setBannerMsg({
        type: 'success',
        text: 'تم تفعيل إشعارات الجهاز بنجاح — سيصلك تنبيه لحظي فور اقتراب عربية المياه من موقعك.',
      });
    }
  };

  const handleSubmitRating = async (req: WaterTankerRequest) => {
    setBusyRequestId(req.id);
    try {
      await updateDoc(doc(db, 'waterTankerRequests', req.id), {
        customerRating: ratingStars,
        customerRatingNote: ratingNote.trim().slice(0, 300),
        updatedAt: serverTimestamp(),
      });
      setRatingTargetId(null);
      setRatingNote('');
      setBannerMsg({ type: 'success', text: 'شكراً لتقييمك خدمة سند عربيات مياه!' });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `waterTankerRequests/${req.id}`);
      setBannerMsg({ type: 'error', text: 'تعذر حفظ التقييم حالياً.' });
    } finally {
      setBusyRequestId(null);
    }
  };

  const renderProgressSteps = (status: WaterTankerRequestStatus) => {
    if (status === 'cancelled') return null;
    const steps: Array<{ key: WaterTankerRequestStatus; label: string }> = [
      { key: 'pending_supervisor', label: 'المشرف' },
      { key: 'dispatched_to_drivers', label: 'بحث عربية' },
      { key: 'driver_accepted', label: 'جاهزة' },
      { key: 'on_the_way', label: 'في الطريق' },
      { key: 'completed', label: 'تم التوصيل' },
    ];
    const currentIdx = steps.findIndex((s) => s.key === status);
    return (
      <div className="grid grid-cols-5 gap-1.5 pt-2">
        {steps.map((st, idx) => {
          const active = idx <= currentIdx;
          return (
            <div key={st.key} className="space-y-1">
              <div
                className={`h-1.5 rounded-full transition-colors ${
                  active ? 'bg-[#0369A1]' : 'bg-slate-200'
                }`}
              />
              <div
                className={`text-[10px] sm:text-[11px] text-center truncate ${
                  active ? 'font-extrabold text-[#0369A1]' : 'text-slate-400'
                }`}
              >
                {st.label}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Top Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToStore}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-[#13202C] hover:text-[#0369A1] transition-colors cursor-pointer"
        >
          <ArrowRight className="w-4 h-4" />
          <span>{isEn ? 'Back to Sanad Store' : 'العودة إلى متجر سند'}</span>
        </button>

        {/* Dedicated Prominent Icon CTA: صاحب عربية مياه · انضم الآن لمتجر سند */}
        <button
          type="button"
          onClick={() => {
            triggerHaptic('light');
            setActiveTab('driver_portal');
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0369A1] hover:bg-[#075985] text-white text-xs sm:text-sm font-extrabold transition-colors cursor-pointer shadow-xs"
        >
          <Droplets className="w-4 h-4 text-cyan-200 shrink-0" />
          <span>
            {myDriverProfile
              ? 'بوابة صاحب عربية المياه'
              : 'صاحب عربية مياه؟ انضم الآن لمتجر سند'}
          </span>
          {eligibleDriverJobsCount > 0 && (
            <span className="font-mono-nums px-1.5 py-0.5 rounded-full bg-[#F59E0B] text-[#13202C] text-[10px] font-extrabold leading-none">
              {eligibleDriverJobsCount}
            </span>
          )}
        </button>
      </div>

      {/* Hero Section */}
      <section className="relative rounded-3xl overflow-hidden bg-[#0C4A6E] min-h-[260px] sm:min-h-[320px] flex items-end">
        {!brokenImages.hero ? (
          <img
            src={WATER_TANKER_VISUALS.hero}
            alt="عربية توصيل مياه شرب نقية للمنازل — سند عربيات مياه مطروح"
            referrerPolicy="no-referrer"
            onError={() => setBrokenImages((prev) => ({ ...prev, hero: true }))}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#0C4A6E] via-[#0369A1] to-[#13202C]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#091E2C]/95 via-[#091E2C]/65 to-[#091E2C]/20" />

        <div className="relative z-10 w-full p-6 sm:p-8 lg:p-10 space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-cyan-200">
            <span>سند عربيات مياه</span>
            <span aria-hidden="true">·</span>
            <span>5 · 10 · 20 · 25 طن</span>
            <span aria-hidden="true">·</span>
            <span>توصيل باللوكيشن GPS</span>
            <span aria-hidden="true">·</span>
            <span>تسعير يومي بإشراف سند</span>
          </div>

          <div className="max-w-3xl space-y-2">
            <h1 className="text-2xl sm:text-4xl font-extrabold text-white leading-tight [text-wrap:balance]">
              {isEn
                ? 'Private Home Water Tankers Delivered Straight To Your GPS Pin'
                : 'اطلب عربية مياه لبيتك بضغطة زر.. باللوكيشن والسعر المعتمد'}
            </h1>
            <p className="text-sm sm:text-base text-sky-100/90 max-w-2xl leading-relaxed">
              {isEn
                ? 'Choose 5, 10, 20, or 25 tons, pin your home location, and receive an instant notification as soon as an approved tanker accepts your order.'
                : 'اختر سعة العربية (5، 10، 20، أو 25 طن) وارفع عنوانك واللوكيشن — يصِل طلبك للمشرف فوراً لإرساله لأقرب عربية متاحة ويصلك تنبيه فور قبول السائق والتكلفة النهائية.'}
            </p>
          </div>

          {/* Live Dynamic Daily Prices Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 max-w-3xl">
            {WATER_TANKER_CAPACITIES.map((cap) => {
              const p = getPriceForCapacity(pricingConfig, cap);
              return (
                <button
                  key={cap}
                  type="button"
                  onClick={() => {
                    setCapacityTons(cap);
                    setActiveTab('book');
                    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className="text-start rounded-xl bg-white/10 hover:bg-white/20 backdrop-blur-xs border border-white/20 px-3.5 py-2.5 transition-colors cursor-pointer"
                >
                  <div className="text-xs font-bold text-cyan-200 font-mono-nums">{cap} طن</div>
                  <div className="text-sm sm:text-base font-extrabold text-white font-mono-nums mt-0.5">
                    {p > 0 ? `${p.toLocaleString('ar-EG')} ج.م` : 'سعر متغيّر'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Segmented Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 p-1.5 bg-slate-100 rounded-2xl border border-slate-200/80">
        <button
          type="button"
          onClick={() => setActiveTab('book')}
          className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'book'
              ? 'bg-white text-[#0369A1] shadow-xs'
              : 'text-slate-600 hover:text-[#13202C]'
          }`}
        >
          <Droplets className="w-4 h-4" />
          <span>طلب عربية مياه</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('my_requests')}
          className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'my_requests'
              ? 'bg-white text-[#0369A1] shadow-xs'
              : 'text-slate-600 hover:text-[#13202C]'
          }`}
        >
          <ClipboardList className="w-4 h-4" />
          <span>طلباتي وتتبع العربية</span>
          {myRequests.length > 0 && (
            <span className="font-mono-nums text-[11px] font-bold text-[#0369A1]">
              ({myRequests.length})
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('driver_portal')}
          className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'driver_portal'
              ? 'bg-white text-[#0369A1] shadow-xs'
              : 'text-slate-600 hover:text-[#13202C]'
          }`}
        >
          <Truck className="w-4 h-4" />
          <span>صاحب عربية مياه؟ انضم الآن</span>
          {eligibleDriverJobsCount > 0 && (
            <span className="font-mono-nums px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] leading-none">
              {eligibleDriverJobsCount}
            </span>
          )}
        </button>

        {isSupervisor && (
          <button
            type="button"
            onClick={() => setActiveTab('supervisor')}
            className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'supervisor'
                ? 'bg-[#13202C] text-white shadow-xs'
                : 'text-[#13202C] hover:bg-white/60'
            }`}
          >
            <ShieldCheck className="w-4 h-4 text-[#F59E0B]" />
            <span>لوحة المشرف والتسعير</span>
            {pendingSupCount > 0 && (
              <span className="font-mono-nums px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] leading-none">
                {pendingSupCount}
              </span>
            )}
          </button>
        )}
      </div>

      {/* Feedback Banner */}
      {bannerMsg && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm font-semibold flex items-center justify-between gap-3 ${
            bannerMsg.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <span>{bannerMsg.text}</span>
          <button
            type="button"
            onClick={() => setBannerMsg(null)}
            className="text-xs font-bold underline cursor-pointer shrink-0"
          >
            إغلاق
          </button>
        </div>
      )}

      {/* TAB 1: BOOK WATER TANKER */}
      {activeTab === 'book' && (
        <div className="space-y-8">
          {/* Two Visual Spotlight Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {WATER_TANKER_SPOTLIGHT_CARDS.map((card) => (
              <div
                key={card.id}
                onClick={() => {
                  setCapacityTons(card.capacityHint);
                  formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className="group rounded-2xl border border-slate-200 bg-white overflow-hidden hover:border-[#0369A1] transition-colors cursor-pointer flex flex-col"
              >
                <div className="relative aspect-[4/3] w-full bg-sky-950 overflow-hidden">
                  {!brokenImages[card.id] ? (
                    <img
                      src={card.image}
                      alt={card.titleAr}
                      referrerPolicy="no-referrer"
                      onError={() => setBrokenImages((prev) => ({ ...prev, [card.id]: true }))}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#0C4A6E] to-[#0369A1] text-white">
                      <Droplets className="w-12 h-12 opacity-60" />
                    </div>
                  )}
                </div>
                <div className="p-5 space-y-1.5 flex-1">
                  <h3 className="text-base font-extrabold text-[#13202C]">
                    {isEn ? card.titleEn : card.titleAr}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {isEn ? card.descEn : card.descAr}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Booking Configurator + Sticky Summary */}
          <div ref={formRef} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={handleSubmitOrder}
              className="lg:col-span-8 rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 space-y-6"
            >
              <div className="border-b border-slate-100 pb-4">
                <h2 className="text-lg sm:text-xl font-extrabold text-[#13202C]">
                  بيانات طلب عربية المياه
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-1">
                  اختر السعة وحدد لوكيشن المنزل ليصِل الطلب فوراً للمشرف ومن ثم لأقرب عربية متاحة.
                </p>
              </div>

              {/* 1. Capacity Selector */}
              <div className="space-y-2.5">
                <label className="block text-sm font-extrabold text-[#13202C]">
                  1. اختر سعة عربية المياه *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {WATER_TANKER_CAPACITIES.map((cap) => {
                    const meta = WATER_TANKER_CAPACITY_META[cap];
                    const livePrice = getPriceForCapacity(pricingConfig, cap);
                    const selected = capacityTons === cap;
                    return (
                      <button
                        key={cap}
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          setCapacityTons(cap);
                        }}
                        className={`text-start p-4 rounded-xl border transition-colors cursor-pointer ${
                          selected
                            ? 'bg-sky-50 border-[#0369A1] ring-1 ring-[#0369A1]'
                            : 'bg-white border-slate-200 hover:border-sky-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-extrabold text-[#13202C]">{meta.ar}</span>
                          <span className="text-sm font-extrabold font-mono-nums text-[#0369A1]">
                            {livePrice > 0
                              ? `${livePrice.toLocaleString('ar-EG')} ج.م`
                              : 'يحدده المشرف'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono-nums mt-0.5">
                          السعة: {meta.litersLabel}
                        </div>
                        <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{meta.descAr}</p>
                      </button>
                    );
                  })}
                </div>
                {pricingConfig.priceNote && (
                  <p className="text-xs text-slate-500 pt-1">{pricingConfig.priceNote}</p>
                )}
              </div>

              {/* 2. Water Type & Urgency */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-extrabold text-[#13202C]">نوع المياه</label>
                  <select
                    value={waterType}
                    onChange={(e) => setWaterType(e.target.value as WaterTankerWaterType)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-[#13202C] focus:outline-none focus:border-[#0369A1]"
                  >
                    <option value="sweet_drinking">
                      {WATER_TANKER_TYPE_LABELS.sweet_drinking.ar}
                    </option>
                    <option value="utility_tank">
                      {WATER_TANKER_TYPE_LABELS.utility_tank.ar}
                    </option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-extrabold text-[#13202C]">موعد التوصيل</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setDeliveryUrgency('asap')}
                      className={`py-2.5 px-3 rounded-xl border text-xs font-extrabold cursor-pointer transition-colors ${
                        deliveryUrgency === 'asap'
                          ? 'bg-[#0369A1] text-white border-[#0369A1]'
                          : 'bg-slate-50 text-[#13202C] border-slate-200'
                      }`}
                    >
                      فوري (أقرب عربية)
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeliveryUrgency('scheduled')}
                      className={`py-2.5 px-3 rounded-xl border text-xs font-extrabold cursor-pointer transition-colors ${
                        deliveryUrgency === 'scheduled'
                          ? 'bg-[#0369A1] text-white border-[#0369A1]'
                          : 'bg-slate-50 text-[#13202C] border-slate-200'
                      }`}
                    >
                      تحديد موعد
                    </button>
                  </div>
                </div>
              </div>

              {deliveryUrgency === 'scheduled' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200/80">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-extrabold text-[#13202C]">
                      التاريخ المطلوب
                    </label>
                    <input
                      type="date"
                      value={preferredDate}
                      onChange={(e) => setPreferredDate(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-mono-nums text-[#13202C]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-extrabold text-[#13202C]">الفترة</label>
                    <select
                      value={preferredSlot}
                      onChange={(e) => setPreferredSlot(e.target.value as OccasionDeliverySlot)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-[#13202C]"
                    >
                      {SLOT_OPTIONS.map((sl) => (
                        <option key={sl} value={sl}>
                          {OCCASION_DELIVERY_SLOT_LABELS[sl].ar}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {/* 3. Customer GPS Location & Address */}
              <div className="space-y-4 pt-2 border-t border-slate-100">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-extrabold text-[#13202C]">
                      2. لوكيشن المنزل والعنوان التفصيلي
                    </h3>
                    <p className="text-xs text-slate-500">
                      مشاركة اللوكيشن (GPS) تسهّل وصول عربية المياه إلى باب منزلك بسرعة ودقة.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={locatingGps}
                    onClick={handleLocateGps}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-300 text-sky-900 text-xs font-extrabold transition-colors cursor-pointer"
                  >
                    {locatingGps ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Crosshair className="w-4 h-4 text-[#0369A1]" />
                    )}
                    <span>{locatingGps ? 'جاري التقاط اللوكيشن...' : 'تحديد موقعي الحالي (GPS)'}</span>
                  </button>
                </div>

                {gpsError && (
                  <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2">
                    {gpsError}
                  </p>
                )}

                {(locationLat !== 0 || locationLink) && (
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 text-emerald-900 font-bold">
                      <MapPin className="w-4 h-4 text-emerald-700 shrink-0" />
                      <span>
                        {locationLat !== 0
                          ? `تم حفظ إحداثيات موقعك: ${formatCoordinatesAr(locationLat, locationLng)}`
                          : 'تم حفظ رابط موقعك على خرائط جوجل'}
                      </span>
                    </div>
                    {(locationLink || buildGoogleMapsLink(locationLat, locationLng)) && (
                      <a
                        href={locationLink || buildGoogleMapsLink(locationLat, locationLng)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-extrabold text-[#0369A1] underline"
                      >
                        <span>معاينة على الخريطة</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-extrabold text-[#13202C]">
                      المنطقة / الحي *
                    </label>
                    <select
                      value={areaName}
                      onChange={(e) => setAreaName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-[#13202C] focus:outline-none focus:border-[#0369A1]"
                    >
                      {MATROUH_WATER_AREAS.map((area) => (
                        <option key={area} value={area}>
                          {area}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-extrabold text-[#13202C]">
                      رابط اللوكيشن من خرائط جوجل (اختياري)
                    </label>
                    <input
                      type="url"
                      dir="ltr"
                      value={locationLink}
                      onChange={(e) => setLocationLink(e.target.value)}
                      placeholder="https://maps.google.com/..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-mono-nums text-[#13202C] focus:outline-none focus:border-[#0369A1]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-extrabold text-[#13202C]">
                    العنوان بالتفصيل (الشارع، رقم المنزل، علامة مميزة) *
                  </label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="مثال: شارع علم الروم بجوار مسجد الفتح عمارة 12 الدور الأرضي"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-[#13202C] focus:outline-none focus:border-[#0369A1]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-extrabold text-[#13202C]">
                    تفاصيل الخزان والشارع (اختياري)
                  </label>
                  <textarea
                    rows={2}
                    value={tankNotes}
                    onChange={(e) => setTankNotes(e.target.value)}
                    placeholder="مثال: خزان أرضي / خزان فوق السطح يحتاج موتور وخرطوم 25 متر / الشارع ضيق..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-[#13202C] focus:outline-none focus:border-[#0369A1]"
                  />
                </div>

                {/* Proximity Approach Alert Distance Selector */}
                <div className="rounded-xl bg-sky-50/70 border border-sky-200/90 p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <BellRing className="w-4 h-4 text-[#0369A1] shrink-0" />
                      <span className="text-xs sm:text-sm font-extrabold text-[#13202C]">
                        تنبيه اقتراب عربية المياه تلقائياً
                      </span>
                    </div>
                    <span className="text-[11px] font-bold text-[#0369A1] font-mono-nums">
                      {proximityAlertMeters > 0
                        ? `تنبيه عند ${formatProximityDistanceAr(proximityAlertMeters)}`
                        : 'التنبيه متوقف'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    اختر المسافة التي تريد أن يصلك عندها إشعار لحظي قبل وصول العربية لتجهيز الخزان أو فتح البوابة.
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    {WATER_TANKER_PROXIMITY_OPTIONS.map((dist) => {
                      const active = proximityAlertMeters === dist;
                      return (
                        <button
                          key={dist}
                          type="button"
                          onClick={() => {
                            triggerHaptic('light');
                            setProximityAlertMeters(dist);
                          }}
                          className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-extrabold font-mono-nums transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-[#0369A1] text-white border-[#0369A1]'
                              : 'bg-white text-[#13202C] border-slate-200 hover:border-[#0369A1]'
                          }`}
                        >
                          {formatProximityDistanceAr(dist)}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        setProximityAlertMeters(0);
                      }}
                      className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
                        proximityAlertMeters === 0
                          ? 'bg-slate-800 text-white border-slate-800'
                          : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'
                      }`}
                    >
                      <BellOff className="w-3.5 h-3.5" />
                      <span>بدون تنبيه</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* 4. Customer Info & Payment Method */}
              <div className="space-y-4 pt-2 border-t border-slate-100">
                <h3 className="text-sm font-extrabold text-[#13202C]">3. بيانات التواصل والدفع</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-extrabold text-[#13202C]">
                      الاسم الكامل *
                    </label>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="اكتب اسمك"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-[#13202C] focus:outline-none focus:border-[#0369A1]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-extrabold text-[#13202C]">
                      رقم الموبايل *
                    </label>
                    <input
                      type="tel"
                      required
                      dir="ltr"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="01xxxxxxxxx"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono-nums text-[#13202C] focus:outline-none focus:border-[#0369A1]"
                    />
                  </div>
                </div>

                <ServicePaymentSelector
                  paymentMethod={paymentMethod}
                  onChangePaymentMethod={setPaymentMethod}
                  transferState={transferDraft}
                  onChangeTransferState={setTransferDraft}
                  amountEgp={currentCapacityPrice}
                  allowEmployeeCredit={true}
                  isVerifiedEmployee={isVerifiedEmployee || isSupervisor}
                  label="طريقة الدفع"
                />
              </div>

              <button
                type="submit"
                disabled={submittingOrder}
                className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-xl bg-[#0369A1] hover:bg-[#075985] text-white text-sm font-extrabold transition-colors disabled:opacity-60 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>
                  {submittingOrder
                    ? 'جاري إرسال طلبك للمشرف...'
                    : `إرسال طلب عربية مياه ${capacityTons} طن للمشرف الآن`}
                </span>
              </button>
            </form>

            {/* Right Sticky Order Summary */}
            <aside className="lg:col-span-4 lg:sticky lg:top-24 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
              <div className="space-y-1 border-b border-slate-100 pb-4">
                <div className="text-xs font-bold text-[#0369A1]">ملخص طلبك المباشر</div>
                <h3 className="text-lg font-extrabold text-[#13202C]">
                  {WATER_TANKER_CAPACITY_META[capacityTons].ar}
                </h3>
                <div className="text-xs text-slate-500 font-mono-nums">
                  {WATER_TANKER_CAPACITY_META[capacityTons].litersLabel} · {areaName}
                </div>
              </div>

              <div className="space-y-2.5 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">السعر المعلن اليوم</span>
                  <span className="font-extrabold font-mono-nums text-[#13202C]">
                    {currentCapacityPrice > 0
                      ? `${currentCapacityPrice.toLocaleString('ar-EG')} ج.م`
                      : 'يُؤكد بواسطة المشرف'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">لوكيشن GPS</span>
                  <span
                    className={`text-xs font-bold ${
                      locationLat !== 0 || locationLink ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {locationLat !== 0 || locationLink ? 'مُرفق وجاهز' : 'يُفضّل تحديده'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">التوقيت</span>
                  <span className="text-xs font-bold text-[#13202C]">
                    {deliveryUrgency === 'asap' ? 'فوري (أقرب عربية)' : preferredDate}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">تنبيه الاقتراب</span>
                  <span className="text-xs font-bold font-mono-nums text-[#0369A1]">
                    {proximityAlertMeters > 0
                      ? `عند بُعد ${formatProximityDistanceAr(proximityAlertMeters)}`
                      : 'متوقف'}
                  </span>
                </div>
              </div>

              <div className="rounded-xl bg-sky-50/80 border border-sky-200/80 p-4 space-y-2 text-xs text-sky-950 leading-relaxed">
                <div className="font-extrabold text-[#0369A1]">كيف تتم الخدمة؟</div>
                <div>1. يصِل طلبك فوراً بإشعار مباشر للمشرف.</div>
                <div>2. يؤكد المشرف السعر ويرسل الطلب لأقرب عربيات مياه متاحة.</div>
                <div>
                  3. فور قبول صاحب العربية، يصلك إشعار فوري بأن العربية جاهزة للوصول إليك بالتكلفة
                  النهائية.
                </div>
              </div>
            </aside>
          </div>
        </div>
      )}

      {/* TAB 2: MY REQUESTS & TRACKING */}
      {activeTab === 'my_requests' && (
        <div className="space-y-4">
          {!userUid || !isVerifiedUser ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-3">
              <p className="text-sm font-bold text-[#13202C]">
                سجّل دخولك لمتابعة طلبات عربيات المياه واستلام تنبيهات القبول والوصول.
              </p>
              <button
                type="button"
                onClick={onRequestAuth}
                className="px-5 py-2.5 rounded-xl bg-[#0369A1] text-white text-xs font-extrabold cursor-pointer"
              >
                تسجيل الدخول
              </button>
            </div>
          ) : myRequests.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-3">
              <Droplets className="w-10 h-10 text-sky-300 mx-auto" />
              <p className="text-sm font-bold text-[#13202C]">لا توجد طلبات عربيات مياه بعد</p>
              <button
                type="button"
                onClick={() => setActiveTab('book')}
                className="px-5 py-2.5 rounded-xl bg-[#0369A1] text-white text-xs font-extrabold cursor-pointer"
              >
                اطلب أول عربية مياه الآن
              </button>
            </div>
          ) : (
            myRequests.map((req) => {
              const meta = WATER_TANKER_STATUS_META[req.status];
              const isReadyOrMoving =
                req.status === 'driver_accepted' || req.status === 'on_the_way';
              return (
                <div
                  key={req.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
                        <span className="font-mono-nums font-bold text-[#13202C]">
                          #{req.requestNumber}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className={`font-extrabold ${meta.textClass}`}>{meta.labelAr}</span>
                      </div>
                      <h3 className="text-lg font-extrabold text-[#13202C]">
                        عربية مياه {req.capacityTons} طن — {req.areaName}
                      </h3>
                      <p className="text-xs text-slate-600">{req.address}</p>
                    </div>

                    <div className="text-end">
                      <div className="text-xs text-slate-500">التكلفة النهائية</div>
                      <div className="text-lg font-extrabold font-mono-nums text-[#0369A1]">
                        {req.finalPriceEgp > 0
                          ? `${req.finalPriceEgp.toLocaleString('ar-EG')} ج.م`
                          : 'قيد التأكيد من المشرف'}
                      </div>
                    </div>
                  </div>

                  <ServicePaymentStatusBadge
                    serviceType="water_tanker"
                    requestId={req.id}
                    requestNumber={req.requestNumber}
                    paymentMethod={req.paymentMethod}
                    amountEgp={req.finalPriceEgp > 0 ? req.finalPriceEgp : req.quotedBasePriceEgp}
                    customerId={req.customerId}
                    customerName={req.customerName}
                    customerPhone={req.customerPhone}
                    customerEmail={userProfile?.email || ''}
                    customerAddress={`${req.areaName} - ${req.address}`}
                  />

                  {renderProgressSteps(req.status)}

                  {/* Instant Customer Alert Box + Live Map Tracking once Driver Accepts */}
                  {isReadyOrMoving && (() => {
                    const hasDriverCoords =
                      typeof req.driverLat === 'number' &&
                      typeof req.driverLng === 'number' &&
                      (Math.abs(req.driverLat) > 0.001 || Math.abs(req.driverLng) > 0.001);
                    const hasCustomerCoords =
                      typeof req.locationLat === 'number' &&
                      typeof req.locationLng === 'number' &&
                      (Math.abs(req.locationLat) > 0.001 || Math.abs(req.locationLng) > 0.001);
                    const mapOpen =
                      toggledTrackMaps[req.id] !== undefined
                        ? toggledTrackMaps[req.id]
                        : req.status === 'on_the_way' || hasDriverCoords;
                    const reqEta = liveEtasByReqId[req.id];
                    const activeThresholdMeters =
                      typeof req.proximityAlertMeters === 'number'
                        ? req.proximityAlertMeters
                        : DEFAULT_WATER_TANKER_PROXIMITY_METERS;
                    const straightDistMeters =
                      hasDriverCoords && hasCustomerCoords
                        ? Math.round(
                            haversineDistanceKm(
                              { lat: req.driverLat!, lng: req.driverLng! },
                              { lat: req.locationLat, lng: req.locationLng }
                            ) * 1000
                          )
                        : null;
                    const measuredDistMeters =
                      straightDistMeters !== null
                        ? straightDistMeters
                        : typeof req.proximityAlertDistanceMeters === 'number'
                          ? req.proximityAlertDistanceMeters
                          : reqEta
                            ? Math.round(reqEta.distanceKm * 1000)
                            : null;
                    const isWithinProximity =
                      Boolean(req.proximityAlertTriggeredAt) ||
                      (activeThresholdMeters > 0 &&
                        straightDistMeters !== null &&
                        straightDistMeters <= activeThresholdMeters);

                    return (
                      <div className="space-y-3">
                        {/* High-Visibility Approaching Alert Banner when Tanker Enters Proximity Zone */}
                        {isWithinProximity && (
                          <div
                            role="status"
                            aria-live="polite"
                            className="rounded-xl bg-amber-50 border border-amber-300 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="flex items-start gap-3 min-w-0">
                              <div className="w-10 h-10 rounded-xl bg-[#D97706] text-white flex items-center justify-center shrink-0">
                                <BellRing className="w-5 h-5" />
                              </div>
                              <div className="space-y-0.5 min-w-0">
                                <div className="text-sm font-extrabold text-amber-950">
                                  عربية المياه أصبحت قريبة منك الآن!
                                </div>
                                <p className="text-xs text-amber-900 leading-relaxed font-mono-nums">
                                  {measuredDistMeters !== null
                                    ? `المسافة الحالية ~${formatProximityDistanceAr(measuredDistMeters)}`
                                    : 'العربية على وشك الوصول إلى موقعك'}
                                  {reqEta?.durationMin
                                    ? ` · الوصول خلال ~${reqEta.durationMin} دقيقة`
                                    : ''}
                                  {' — يرجى الاستعداد للاستقبال وتجهيز الخزان.'}
                                </p>
                              </div>
                            </div>
                            {req.assignedDriverPhone && (
                              <a
                                href={`tel:${req.assignedDriverPhone}`}
                                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#13202C] hover:bg-[#1E3142] text-white text-xs font-extrabold whitespace-nowrap shrink-0"
                              >
                                <Phone className="w-3.5 h-3.5" />
                                <span>تواصل سريع مع السائق</span>
                              </a>
                            )}
                          </div>
                        )}

                        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="space-y-1">
                            <div className="text-sm font-extrabold text-emerald-900 flex flex-wrap items-center gap-2">
                              <span>
                                {req.status === 'on_the_way'
                                  ? 'عربية المياه في الطريق إلى موقعك الآن!'
                                  : 'عربية المياه جاهزة للوصول إليك!'}
                              </span>
                              {reqEta && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#0369A1] text-white text-xs font-mono-nums">
                                  <Clock className="w-3.5 h-3.5" />
                                  <span>
                                    الوصول المتوقع ~{reqEta.durationMin} دقيقة ({reqEta.distanceKm.toFixed(1)} كم)
                                  </span>
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-emerald-800 flex flex-wrap items-center gap-2">
                              <span>السائق: {req.assignedDriverName}</span>
                              {req.assignedTruckPlate && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono-nums">{req.assignedTruckPlate}</span>
                                </>
                              )}
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-nums font-bold">
                                التكلفة النهائية: {req.finalPriceEgp.toLocaleString('ar-EG')} ج.م
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setToggledTrackMaps((prev) => ({ ...prev, [req.id]: !mapOpen }))
                              }
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0369A1] hover:bg-[#075985] text-white text-xs font-extrabold cursor-pointer transition-colors whitespace-nowrap"
                            >
                              <Radio className="w-3.5 h-3.5 animate-pulse" />
                              <span>{mapOpen ? 'إخفاء الخريطة' : 'تتبع العربية وموعد الوصول'}</span>
                            </button>
                            {req.assignedDriverPhone && (
                              <>
                                <a
                                  href={`tel:${req.assignedDriverPhone}`}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 text-white text-xs font-extrabold hover:bg-emerald-800 whitespace-nowrap"
                                >
                                  <Phone className="w-3.5 h-3.5" />
                                  <span>اتصال بالسائق</span>
                                </a>
                                <a
                                  href={`https://wa.me/${normalizeWhatsAppPhone(req.assignedDriverPhone)}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-emerald-300 text-emerald-900 text-xs font-extrabold hover:bg-emerald-100 whitespace-nowrap"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" />
                                  <span>واتساب</span>
                                </a>
                              </>
                            )}
                          </div>
                        </div>

                        {/* Live Adjustable Proximity Alert Control Strip */}
                        <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                          <div className="flex items-center gap-2 text-xs text-[#13202C] min-w-0">
                            <BellRing className="w-4 h-4 text-[#0369A1] shrink-0" />
                            <span className="font-bold">
                              مسافة التنبيه اللحظي بالاقتراب:
                            </span>
                            <span className="text-slate-600 font-mono-nums">
                              {activeThresholdMeters > 0
                                ? formatProximityDistanceAr(activeThresholdMeters)
                                : 'متوقف'}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {WATER_TANKER_PROXIMITY_OPTIONS.map((dist) => {
                              const active = activeThresholdMeters === dist;
                              return (
                                <button
                                  key={dist}
                                  type="button"
                                  disabled={savingProximityId === req.id}
                                  onClick={() => handleUpdateProximityAlertMeters(req, dist)}
                                  className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-extrabold font-mono-nums transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                                    active
                                      ? 'bg-[#0369A1] text-white border-[#0369A1]'
                                      : 'bg-white text-slate-700 border-slate-200 hover:border-[#0369A1]'
                                  }`}
                                >
                                  {formatProximityDistanceAr(dist)}
                                </button>
                              );
                            })}
                            <button
                              type="button"
                              disabled={savingProximityId === req.id}
                              onClick={() => handleUpdateProximityAlertMeters(req, 0)}
                              className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                                activeThresholdMeters === 0
                                  ? 'bg-slate-800 text-white border-slate-800'
                                  : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'
                              }`}
                            >
                              إيقاف
                            </button>
                            {notifPermState === 'default' && (
                              <button
                                type="button"
                                onClick={handleEnableDeviceNotifications}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 text-[11px] font-extrabold cursor-pointer whitespace-nowrap"
                              >
                                <Bell className="w-3 h-3" />
                                <span>تفعيل إشعارات الجهاز</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {mapOpen && (
                          <LiveVehicleTrackerMap
                            variant="water_tanker"
                            driverLocation={
                              hasDriverCoords
                                ? { lat: req.driverLat!, lng: req.driverLng! }
                                : null
                            }
                            destinationLocation={
                              hasCustomerCoords
                                ? { lat: req.locationLat, lng: req.locationLng }
                                : null
                            }
                            destinationLabel="موقعك للتوصيل"
                            driverName={req.assignedDriverName || 'سائق عربية المياه'}
                            vehicleLabel={
                              req.assignedTruckPlate
                                ? `عربية ${req.capacityTons} طن · ${req.assignedTruckPlate}`
                                : `عربية ${req.capacityTons} طن`
                            }
                            statusLabel={
                              isWithinProximity
                                ? 'عربية المياه قريبة من موقعك الآن'
                                : req.status === 'on_the_way'
                                  ? 'عربية المياه في الطريق إليك الآن'
                                  : 'العربية جاهزة للتحرك إليك'
                            }
                            updatedAtMs={getTsMillis(req.driverLastLocationAt ?? req.updatedAt)}
                            heightClassName="h-[290px] sm:h-[340px]"
                            proximityAlertMeters={activeThresholdMeters}
                            onEtaComputed={(etaRes) =>
                              setLiveEtasByReqId((prev) => ({ ...prev, [req.id]: etaRes }))
                            }
                          />
                        )}
                      </div>
                    );
                  })()}

                  {req.supervisorNote && (
                    <div className="text-xs text-slate-600 bg-slate-50 rounded-xl px-3.5 py-2.5">
                      ملاحظة المشرف: {req.supervisorNote}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    {(req.status === 'pending_supervisor' ||
                      req.status === 'dispatched_to_drivers') && (
                      <button
                        type="button"
                        disabled={busyRequestId === req.id}
                        onClick={() => handleCustomerCancel(req)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 text-rose-700 text-xs font-bold hover:bg-rose-50 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>إلغاء الطلب</span>
                      </button>
                    )}

                    {req.status === 'completed' && req.customerRating === 0 && (
                      <div className="w-full space-y-2.5">
                        {ratingTargetId === req.id ? (
                          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-3">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-[#13202C]">تقييم التوصيل:</span>
                              {[1, 2, 3, 4, 5].map((n) => (
                                <button
                                  key={n}
                                  type="button"
                                  onClick={() => setRatingStars(n)}
                                  className="cursor-pointer"
                                >
                                  <Star
                                    className={`w-5 h-5 ${
                                      n <= ratingStars
                                        ? 'fill-amber-400 text-amber-500'
                                        : 'text-slate-300'
                                    }`}
                                  />
                                </button>
                              ))}
                            </div>
                            <input
                              type="text"
                              value={ratingNote}
                              onChange={(e) => setRatingNote(e.target.value)}
                              placeholder="ملاحظتك على جودة المياه وسرعة الوصول (اختياري)"
                              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                            />
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={busyRequestId === req.id}
                                onClick={() => handleSubmitRating(req)}
                                className="px-4 py-1.5 rounded-lg bg-[#0369A1] text-white text-xs font-extrabold cursor-pointer"
                              >
                                حفظ التقييم
                              </button>
                              <button
                                type="button"
                                onClick={() => setRatingTargetId(null)}
                                className="px-3 py-1.5 rounded-lg text-xs text-slate-600 cursor-pointer"
                              >
                                إلغاء
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setRatingTargetId(req.id);
                              setRatingStars(5);
                              setRatingNote('');
                            }}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-amber-200 bg-amber-50 text-amber-900 text-xs font-extrabold cursor-pointer"
                          >
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                            <span>قيّم الخدمة والسائق</span>
                          </button>
                        )}
                      </div>
                    )}

                    {req.customerRating > 0 && (
                      <div className="text-xs font-bold text-amber-700 flex items-center gap-1.5">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                        <span className="font-mono-nums">تقييمك: {req.customerRating} / 5</span>
                        {req.customerRatingNote && (
                          <span className="text-slate-500 font-normal">
                            · {req.customerRatingNote}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 3: WATER TANKER DRIVER PORTAL */}
      {activeTab === 'driver_portal' && (
        <WaterTankerDriverPortalPanel
          userUid={userUid}
          isVerifiedUser={isVerifiedUser}
          isSupervisor={isSupervisor}
          userDisplayName={userDisplayName}
          userProfile={userProfile}
          myDriverProfile={myDriverProfile}
          allDrivers={allDrivers}
          dispatchedRequests={dispatchedRequests}
          myAssignedRequests={myAssignedRequests}
          onRequestAuth={onRequestAuth}
        />
      )}

      {/* TAB 4: SUPERVISOR PRICING & DISPATCH CONSOLE */}
      {activeTab === 'supervisor' && isSupervisor && (
        <div className="space-y-6">
          {/* A. Live Dynamic Pricing Editor (5 / 10 / 20 / 25 Tons) */}
          <form
            onSubmit={handleSaveSupervisorPricing}
            className="rounded-2xl border border-sky-200 bg-white p-5 sm:p-6 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-[#13202C]">
                  تسعير عربيات المياه اليومي (5 / 10 / 20 / 25 طن)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  عدّل سعر كل سعة في أي وقت حسب تغيّر أسعار السوق — تُحسب نسبة التطبيق (8%) وصافي
                  صاحب العربية (92%) تلقائياً.
                </p>
              </div>
              {pricingConfig.updatedByName && (
                <div className="text-xs text-slate-500">
                  آخر تحديث بواسطة: <span className="font-bold">{pricingConfig.updatedByName}</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {(
                [
                  { cap: 5 as WaterTankerCapacity, val: price5Input, set: setPrice5Input },
                  { cap: 10 as WaterTankerCapacity, val: price10Input, set: setPrice10Input },
                  { cap: 20 as WaterTankerCapacity, val: price20Input, set: setPrice20Input },
                  { cap: 25 as WaterTankerCapacity, val: price25Input, set: setPrice25Input },
                ] as const
              ).map(({ cap, val, set }) => {
                const preview = calculateWaterTankerCommission(Number(val) || 0);
                return (
                  <div
                    key={cap}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2"
                  >
                    <label className="block text-xs font-extrabold text-[#13202C]">
                      سعر عربية {cap} طن (ج.م)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={50000}
                      value={val}
                      onChange={(e) => set(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm font-mono-nums font-extrabold text-[#13202C] focus:outline-none focus:border-[#0369A1]"
                    />
                    <div className="text-[11px] font-mono-nums text-slate-600 space-y-0.5">
                      <div>نسبة التطبيق 8%: {preview.appFeeEgp.toLocaleString('ar-EG')} ج.م</div>
                      <div className="text-emerald-700 font-bold">
                        صافي صاحب العربية 92%: {preview.driverNetEgp.toLocaleString('ar-EG')} ج.م
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
              <div className="flex-1 space-y-1.5">
                <label className="block text-xs font-extrabold text-[#13202C]">
                  ملاحظة تسعير تظهر للعملاء (اختياري)
                </label>
                <input
                  type="text"
                  value={priceNoteInput}
                  onChange={(e) => setPriceNoteInput(e.target.value)}
                  placeholder="مثال: الأسعار محدثة اليوم داخل مرسى مطروح وقد تختلف للمناطق البعيدة"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm text-[#13202C]"
                />
              </div>
              <button
                type="submit"
                disabled={savingPricing}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#0369A1] hover:bg-[#075985] text-white text-xs sm:text-sm font-extrabold transition-colors disabled:opacity-60 cursor-pointer shrink-0"
              >
                <Save className="w-4 h-4" />
                <span>{savingPricing ? 'جاري الحفظ...' : 'حفظ وتحديث الأسعار فوراً'}</span>
              </button>
            </div>
          </form>

          {/* B. Currently Available Approved Water Tankers Strip */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm sm:text-base font-extrabold text-[#13202C]">
                العربيات المتاحة حالياً للانطلاق ({availableApprovedDrivers.length} من أصل{' '}
                {allDrivers.filter((d) => d.status === 'approved' && d.active).length} معتمد)
              </h3>
              <button
                type="button"
                onClick={() => setActiveTab('driver_portal')}
                className="text-xs font-bold text-[#0369A1] hover:underline cursor-pointer"
              >
                إدارة واعتماد السائقين
              </button>
            </div>

            {availableApprovedDrivers.length === 0 ? (
              <p className="text-xs text-slate-500">
                لا توجد عربيات مياه مفعّلة على وضع «متاح الآن» حالياً. يمكنك تفعيل أو إضافة سائقين من
                تبويب «صاحب عربية مياه؟ انضم الآن».
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {availableApprovedDrivers.map((drv) => (
                  <div
                    key={drv.id}
                    className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5 space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-[#13202C]">{drv.driverName}</span>
                      <a
                        href={`tel:${drv.phone}`}
                        className="font-mono-nums font-bold text-[#0369A1]"
                      >
                        {drv.phone}
                      </a>
                    </div>
                    <div className="text-slate-600">
                      {drv.capacities.map((c) => `${c} طن`).join(' · ')} · {drv.truckPlate}
                    </div>
                    <div className="text-slate-500 truncate">{drv.coverageArea}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* C. Supervisor Orders Queue (Price & Dispatch to Tanker Owners) */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-base font-extrabold text-[#13202C]">
                طلبات العملاء ({filteredSupervisorRequests.length})
              </h3>
              <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-xl">
                {(
                  [
                    ['all', 'الكل'],
                    ['pending', `جديد (${pendingSupCount})`],
                    ['dispatched', 'مُرسل للسائقين'],
                    ['active', 'تم القبول / في الطريق'],
                    ['done', 'مكتمل / ملغي'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSupFilter(key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      supFilter === key
                        ? 'bg-white text-[#13202C] shadow-xs'
                        : 'text-slate-600 hover:text-[#13202C]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {filteredSupervisorRequests.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                لا توجد طلبات في هذا التصنيف حالياً.
              </div>
            ) : (
              filteredSupervisorRequests.map((req) => {
                const meta = WATER_TANKER_STATUS_META[req.status];
                const defaultSuggestedPrice =
                  req.finalPriceEgp || getPriceForCapacity(pricingConfig, req.capacityTons) || 0;
                const priceDraftVal = supPriceDrafts[req.id] ?? String(defaultSuggestedPrice || '');
                const splitPreview = calculateWaterTankerCommission(Number(priceDraftVal) || 0);
                const matchingDrivers = availableApprovedDrivers.filter((d) =>
                  d.capacities.includes(req.capacityTons)
                );
                const mapsUrl =
                  req.locationLink || buildGoogleMapsLink(req.locationLat, req.locationLng);

                return (
                  <div
                    key={req.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
                          <span className="font-mono-nums font-extrabold text-[#13202C]">
                            #{req.requestNumber}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className={`font-extrabold ${meta.textClass}`}>{meta.labelAr}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-bold text-[#0369A1]">{req.capacityTons} طن</span>
                        </div>
                        <h4 className="text-base font-extrabold text-[#13202C]">
                          {req.customerName} ·{' '}
                          <a
                            href={`tel:${req.customerPhone}`}
                            className="font-mono-nums text-[#0369A1] hover:underline"
                          >
                            {req.customerPhone}
                          </a>
                        </h4>
                        <div className="text-xs text-slate-600 flex flex-wrap items-center gap-2">
                          <MapPin className="w-3.5 h-3.5 text-[#0369A1]" />
                          <span>
                            {req.areaName} — {req.address}
                          </span>
                        </div>
                        {req.deliveryUrgency === 'scheduled' && req.preferredDate && (
                          <div className="text-xs text-slate-500 flex items-center gap-1.5">
                            <CalendarDays className="w-3.5 h-3.5" />
                            <span className="font-mono-nums">{req.preferredDate}</span>
                            {req.preferredSlot && (
                              <span>· {OCCASION_DELIVERY_SLOT_LABELS[req.preferredSlot].ar}</span>
                            )}
                          </div>
                        )}
                        {req.tankNotes && (
                          <div className="text-xs text-slate-500">ملاحظة العميل: {req.tankNotes}</div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {mapsUrl && (
                          <a
                            href={mapsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-sky-200 bg-sky-50 text-sky-900 text-xs font-bold hover:bg-sky-100"
                          >
                            <Navigation className="w-3.5 h-3.5" />
                            <span>لوكيشن العميل (GPS)</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                        <a
                          href={`https://wa.me/${normalizeWhatsAppPhone(req.customerPhone)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs font-bold hover:bg-emerald-100"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>واتساب</span>
                        </a>
                      </div>
                    </div>

                    {/* Supervisor Pricing & Dispatch Controls for Pending / Dispatched Orders */}
                    {(req.status === 'pending_supervisor' ||
                      req.status === 'dispatched_to_drivers') && (
                      <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="space-y-1">
                            <label className="block text-[11px] font-extrabold text-[#13202C]">
                              التكلفة النهائية للعميل (ج.م) *
                            </label>
                            <input
                              type="number"
                              min={1}
                              max={50000}
                              value={priceDraftVal}
                              onChange={(e) =>
                                setSupPriceDrafts((prev) => ({ ...prev, [req.id]: e.target.value }))
                              }
                              placeholder="اكتب السعر"
                              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm font-mono-nums font-extrabold text-[#13202C]"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="block text-[11px] font-extrabold text-[#13202C]">
                              إرسال إلى (متاح لسعة {req.capacityTons} طن: {matchingDrivers.length})
                            </label>
                            <select
                              value={supTargetDriverDrafts[req.id] ?? req.targetDriverUid ?? ''}
                              onChange={(e) =>
                                setSupTargetDriverDrafts((prev) => ({
                                  ...prev,
                                  [req.id]: e.target.value,
                                }))
                              }
                              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs text-[#13202C]"
                            >
                              <option value="">
                                كل أصحاب عربيات {req.capacityTons} طن المتاحين (بث للقبول الأسرع)
                              </option>
                              {matchingDrivers.map((d) => (
                                <option key={d.id} value={d.ownerUid}>
                                  {d.driverName} — {d.truckPlate} ({d.phone})
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="space-y-1">
                            <label className="block text-[11px] font-extrabold text-[#13202C]">
                              ملاحظة للعميل / السائق
                            </label>
                            <input
                              type="text"
                              value={supNoteDrafts[req.id] ?? req.supervisorNote ?? ''}
                              onChange={(e) =>
                                setSupNoteDrafts((prev) => ({ ...prev, [req.id]: e.target.value }))
                              }
                              placeholder="مثال: السعر شامل موتور الرفع"
                              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs text-[#13202C]"
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                          <div className="text-xs font-mono-nums text-slate-700 flex flex-wrap items-center gap-3">
                            <span>
                              نسبة التطبيق (8%):{' '}
                              <strong className="text-[#C86D24]">
                                {splitPreview.appFeeEgp.toLocaleString('ar-EG')} ج.م
                              </strong>
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>
                              صافي صاحب العربية (92%):{' '}
                              <strong className="text-emerald-700">
                                {splitPreview.driverNetEgp.toLocaleString('ar-EG')} ج.م
                              </strong>
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={busyRequestId === req.id}
                              onClick={() => handleSupervisorDispatch(req)}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0369A1] hover:bg-[#075985] text-white text-xs font-extrabold cursor-pointer"
                            >
                              <Send className="w-3.5 h-3.5" />
                              <span>
                                {req.status === 'dispatched_to_drivers'
                                  ? 'تحديث السعر وإعادة البث للسائقين'
                                  : 'اعتماد السعر وإرسال لأصحاب العربيات'}
                              </span>
                            </button>
                            <button
                              type="button"
                              disabled={busyRequestId === req.id}
                              onClick={() => handleSupervisorUpdateStatus(req, 'cancelled')}
                              className="px-3 py-2 rounded-xl border border-rose-200 text-rose-700 text-xs font-bold hover:bg-rose-50 cursor-pointer"
                            >
                              إلغاء
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Accepted / On The Way / Completed Summary */}
                    {req.assignedDriverName && (
                      <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div className="space-y-0.5">
                          <div className="font-extrabold text-emerald-950">
                            السائق المقبول: {req.assignedDriverName} ({req.assignedTruckPlate}) ·{' '}
                            <a
                              href={`tel:${req.assignedDriverPhone}`}
                              className="font-mono-nums underline"
                            >
                              {req.assignedDriverPhone}
                            </a>
                          </div>
                          <div className="font-mono-nums text-emerald-900">
                            الإجمالي: {req.finalPriceEgp.toLocaleString('ar-EG')} ج.م · عمولة سند 8%:{' '}
                            {req.appFeeEgp.toLocaleString('ar-EG')} ج.م · صافي السائق 92%:{' '}
                            {req.driverNetEgp.toLocaleString('ar-EG')} ج.م
                          </div>
                        </div>

                        {(req.status === 'driver_accepted' || req.status === 'on_the_way') && (
                          <div className="flex items-center gap-2">
                            {req.status === 'driver_accepted' && (
                              <button
                                type="button"
                                disabled={busyRequestId === req.id}
                                onClick={() => handleSupervisorUpdateStatus(req, 'on_the_way')}
                                className="px-3 py-1.5 rounded-lg bg-[#0369A1] text-white font-bold cursor-pointer"
                              >
                                تحديث: في الطريق
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={busyRequestId === req.id}
                              onClick={() => handleSupervisorUpdateStatus(req, 'completed')}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
                            >
                              تأكيد إتمام التوصيل
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
