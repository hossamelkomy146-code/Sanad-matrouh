import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  AlertTriangle,
  BatteryCharging,
  CheckCircle2,
  Clock,
  Crosshair,
  Disc,
  Fuel,
  KeyRound,
  Loader2,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Power,
  Radio,
  Send,
  ShieldAlert,
  ShieldCheck,
  Star,
  Truck,
  Wrench,
  XCircle,
} from 'lucide-react';
import { db } from '../lib/firebase';
import {
  ROADSIDE_APP_FEE_PERCENT,
  ROADSIDE_CORRIDORS,
  ROADSIDE_PROVIDER_TYPE_META,
  ROADSIDE_SERVICE_META,
  ROADSIDE_STATUS_META,
  RoadsideMapPin,
  RoadsideProvider,
  RoadsideProviderType,
  RoadsideRequest,
  RoadsideServiceType,
  UserProfile,
} from '../types';
import {
  formatCoordinatesAr,
  haversineDistanceKm,
  LatLngPoint,
  MATROUH_DEFAULT_CENTER,
} from '../utils/matrouhGeo';
import type { PaymentMethod } from '../types';
import { ServicePaymentSelector } from './ServicePaymentSelector';
import { ServicePaymentStatusBadge } from './ServicePaymentStatusBadge';
import { ProviderCollectionBadge } from './ProviderCollectionBadge';
import {
  DEFAULT_SERVICE_TRANSFER_DRAFT,
  ServiceTransferDraft,
  finalizeServicePaymentAfterBooking,
} from '../utils/servicePayments';
import type { RouteComputationResult } from './SanadCarMap';
import { isInsideEgyptBounds, RoadsideLiveStage, SanadRoadsideMap } from './SanadRoadsideMap';
import { SanadRoadsideStatusIndicator } from './SanadRoadsideStatusIndicator';
import { IssuePhotosGallery, IssuePhotosPicker } from './IssuePhotosPicker';

export type SanadRoadsideTab = 'request' | 'provider';

interface SanadRoadsideViewProps {
  currentUserUid: string | null;
  currentUserEmail: string | null;
  userProfile: UserProfile | null;
  initialTab?: SanadRoadsideTab;
  onOpenAuth: () => void;
  onBackToStore: () => void;
}

const SERVICE_ICONS: Record<RoadsideServiceType, React.ComponentType<{ className?: string }>> = {
  winch_tow: Truck,
  tire_change: Disc,
  battery_jump: BatteryCharging,
  fuel_delivery: Fuel,
  quick_mechanic: Wrench,
  lockout: KeyRound,
};

function generateRoadsideNumber(): string {
  const rand = Math.floor(10000 + Math.random() * 89999);
  return `SOS-${rand}`;
}

function normalizeEgyptPhoneForWhatsApp(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('20')) return digits;
  if (digits.startsWith('0')) return `2${digits}`;
  return `20${digits}`;
}

function toTimestampMs(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'number') return val;
  if (typeof val === 'object' && val !== null && 'toMillis' in val) {
    const fn = (val as { toMillis?: () => number }).toMillis;
    if (typeof fn === 'function') return fn();
  }
  if (typeof val === 'object' && val !== null && 'seconds' in val) {
    const sec = (val as { seconds?: number }).seconds;
    if (typeof sec === 'number') return sec * 1000;
  }
  return 0;
}

export function SanadRoadsideView({
  currentUserUid,
  currentUserEmail,
  userProfile,
  initialTab = 'request',
  onOpenAuth,
  onBackToStore,
}: SanadRoadsideViewProps) {
  const [activeTab, setActiveTab] = useState<SanadRoadsideTab>(initialTab);
  const [onlineUnits, setOnlineUnits] = useState<RoadsideMapPin[]>([]);
  const [selectedUnit, setSelectedUnit] = useState<RoadsideMapPin | null>(null);

  // Customer request state
  const [breakdownPoint, setBreakdownPoint] = useState<LatLngPoint | null>(MATROUH_DEFAULT_CENTER);
  const [focusPoint, setFocusPoint] = useState<LatLngPoint | null>(null);
  const [locatingUser, setLocatingUser] = useState(false);
  const [locationLabel, setLocationLabel] = useState('مرسى مطروح — حدّد موقعك على الخريطة أو بـ GPS');
  const [serviceType, setServiceType] = useState<RoadsideServiceType>('winch_tow');
  const [corridorLabel, setCorridorLabel] = useState<string>(ROADSIDE_CORRIDORS[0]);
  const [towDestination, setTowDestination] = useState('');
  const [vehicleInfo, setVehicleInfo] = useState('');
  const [problemNotes, setProblemNotes] = useState('');
  const [issuePhotoUrls, setIssuePhotoUrls] = useState<string[]>([]);
  const [customerPhone, setCustomerPhone] = useState(userProfile?.phone || '');
  const [submittingRequest, setSubmittingRequest] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [transferDraft, setTransferDraft] = useState<ServiceTransferDraft>(
    DEFAULT_SERVICE_TRANSFER_DRAFT
  );

  // Customer requests & actions
  const [myRequests, setMyRequests] = useState<RoadsideRequest[]>([]);
  const [cancelTargetId, setCancelTargetId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [ratingTargetId, setRatingTargetId] = useState<string | null>(null);
  const [ratingStars, setRatingStars] = useState(5);
  const [ratingNote, setRatingNote] = useState('');

  // Provider state
  const [myProvider, setMyProvider] = useState<RoadsideProvider | null>(null);
  const [loadingProvider, setLoadingProvider] = useState(false);
  const [assignedJobs, setAssignedJobs] = useState<RoadsideRequest[]>([]);
  const [shiftBusy, setShiftBusy] = useState(false);
  const [providerPoint, setProviderPoint] = useState<LatLngPoint>(MATROUH_DEFAULT_CENTER);
  const [providerFocusPoint, setProviderFocusPoint] = useState<LatLngPoint | null>(null);

  // Provider registration / resubmit form
  const [regName, setRegName] = useState(userProfile?.fullName || '');
  const [regPhone, setRegPhone] = useState(userProfile?.phone || '');
  const [regUnitType, setRegUnitType] = useState<RoadsideProviderType>('winch_truck');
  const [regVehicleModel, setRegVehicleModel] = useState('');
  const [regPlateNumber, setRegPlateNumber] = useState('');
  const [regCoverageArea, setRegCoverageArea] = useState('مرسى مطروح وطريق إسكندرية - مطروح والساحل الشمالي');
  const [regNotes, setRegNotes] = useState('');
  const [submittingProvider, setSubmittingProvider] = useState(false);

  // Feedback banner
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [providerApproachRoute, setProviderApproachRoute] = useState<RouteComputationResult | null>(null);
  const [syncingProviderGpsNow, setSyncingProviderGpsNow] = useState(false);

  const roadsideMapSectionRef = useRef<HTMLDivElement | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const lastGpsSyncRef = useRef<number>(0);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (userProfile?.phone && !customerPhone) setCustomerPhone(userProfile.phone);
    if (userProfile?.fullName && !regName) setRegName(userProfile.fullName);
    if (userProfile?.phone && !regPhone) setRegPhone(userProfile.phone);
  }, [userProfile, customerPhone, regName, regPhone]);

  // 1. Live online rescue units from PII-free roadsideMapPins
  useEffect(() => {
    const q = query(collection(db, 'roadsideMapPins'), where('isOnline', '==', true));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: RoadsideMapPin[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<RoadsideMapPin, 'id'>) }))
          .filter((u) => u.isOnline && isInsideEgyptBounds(u.lat, u.lng));
        setOnlineUnits(list);
      },
      () => {
        // Ignore transient offline errors
      }
    );
    return () => unsub();
  }, []);

  // 2. Customer's own roadside requests
  useEffect(() => {
    if (!currentUserUid) {
      setMyRequests([]);
      return;
    }
    const q = query(
      collection(db, 'roadsideRequests'),
      where('customerId', '==', currentUserUid)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<RoadsideRequest, 'id'>) }))
          .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));
        setMyRequests(list);
      },
      () => {}
    );
    return () => unsub();
  }, [currentUserUid]);

  // 3. Provider profile listener
  useEffect(() => {
    if (!currentUserUid) {
      setMyProvider(null);
      return;
    }
    setLoadingProvider(true);
    const unsub = onSnapshot(
      doc(db, 'roadsideProviders', currentUserUid),
      (snap) => {
        if (snap.exists()) {
          const data = { id: snap.id, ...(snap.data() as Omit<RoadsideProvider, 'id'>) };
          setMyProvider(data);
          if (isInsideEgyptBounds(data.lat, data.lng)) {
            setProviderPoint({ lat: data.lat, lng: data.lng });
          }
          if (data.status === 'rejected') {
            setRegName(data.providerName);
            setRegPhone(data.providerPhone);
            setRegUnitType(data.unitType);
            setRegVehicleModel(data.vehicleModel);
            setRegPlateNumber(data.plateNumber);
            setRegCoverageArea(data.coverageArea);
            setRegNotes(data.notes);
          }
        } else {
          setMyProvider(null);
        }
        setLoadingProvider(false);
      },
      () => {
        setLoadingProvider(false);
      }
    );
    return () => unsub();
  }, [currentUserUid]);

  // 4. Assigned rescue jobs for approved provider
  useEffect(() => {
    if (!currentUserUid || !myProvider || myProvider.status !== 'approved') {
      setAssignedJobs([]);
      return;
    }
    const q = query(
      collection(db, 'roadsideRequests'),
      where('assignedProviderId', '==', currentUserUid)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<RoadsideRequest, 'id'>) }))
          .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));
        setAssignedJobs(list);
      },
      () => {}
    );
    return () => unsub();
  }, [currentUserUid, myProvider]);

  // GPS locate helper
  const locateViaGps = useCallback(
    (target: 'customer' | 'provider') => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        setFeedback({
          type: 'error',
          text: 'المتصفح لا يدعم تحديد الموقع تلقائياً — اضغط مباشرة على الخريطة لتحديد الموقع.',
        });
        return;
      }
      setLocatingUser(true);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const { latitude, longitude } = pos.coords;
          setLocatingUser(false);
          if (!isInsideEgyptBounds(latitude, longitude)) {
            setFeedback({
              type: 'info',
              text: 'موقع الـ GPS خارج نطاق التغطية في مصر — اضغط على الخريطة لتحديد مكان العطل يدوياً.',
            });
            return;
          }
          const pt = { lat: latitude, lng: longitude };
          if (target === 'customer') {
            setBreakdownPoint(pt);
            setFocusPoint(pt);
            setLocationLabel(`موقعي الحالي عبر GPS (${formatCoordinatesAr(latitude, longitude)})`);
          } else {
            setProviderPoint(pt);
            setProviderFocusPoint(pt);
          }
        },
        () => {
          setLocatingUser(false);
          setFeedback({
            type: 'info',
            text: 'لم يتم تفعيل إذن الموقع — يمكنك الضغط مباشرة على الخريطة لتحديد مكان العطل بدقة.',
          });
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 15000 }
      );
    },
    []
  );

  // Auto-request GPS gently once on mount when in request tab
  const didAutoLocateRef = useRef(false);
  useEffect(() => {
    if (activeTab === 'request' && !didAutoLocateRef.current) {
      didAutoLocateRef.current = true;
      if (typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const { latitude, longitude } = pos.coords;
            if (isInsideEgyptBounds(latitude, longitude)) {
              const pt = { lat: latitude, lng: longitude };
              setBreakdownPoint(pt);
              setFocusPoint(pt);
              setLocationLabel(`موقعي الحالي عبر GPS (${formatCoordinatesAr(latitude, longitude)})`);
            }
          },
          () => {
            // Silent fallback to default Matrouh center
          },
          { enableHighAccuracy: true, timeout: 6000, maximumAge: 30000 }
        );
      }
    }
  }, [activeTab]);

  // Active provider jobs & continuous live GPS sync while shift is ON or an active rescue is assigned
  const activeProviderJobs = useMemo(
    () =>
      assignedJobs.filter(
        (j) => j.status === 'dispatched' || j.status === 'arrived' || j.status === 'working'
      ),
    [assignedJobs]
  );

  const completedProviderJobs = useMemo(
    () => assignedJobs.filter((j) => j.status === 'completed'),
    [assignedJobs]
  );

  const activeAssignedJobIdsRef = useRef<string[]>([]);
  useEffect(() => {
    activeAssignedJobIdsRef.current = activeProviderJobs.map((j) => j.id);
  }, [activeProviderJobs]);

  const syncProviderCoordsToFirestore = useCallback(
    async (provider: RoadsideProvider, pt: LatLngPoint) => {
      if (!currentUserUid || !isInsideEgyptBounds(pt.lat, pt.lng)) return;
      const ratingAvg =
        provider.ratingCount > 0
          ? Math.round((provider.ratingSum / provider.ratingCount) * 10) / 10
          : 0;
      const writes: Array<Promise<unknown>> = [
        updateDoc(doc(db, 'roadsideProviders', currentUserUid), {
          lat: pt.lat,
          lng: pt.lng,
          lastLocationAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
        ...activeAssignedJobIdsRef.current.map((jobId) =>
          updateDoc(doc(db, 'roadsideRequests', jobId), {
            providerLat: pt.lat,
            providerLng: pt.lng,
            updatedAt: serverTimestamp(),
          }).catch(() => {})
        ),
      ];
      if (provider.isOnline) {
        writes.push(
          setDoc(doc(db, 'roadsideMapPins', currentUserUid), {
            providerUid: currentUserUid,
            providerName: provider.providerName,
            unitType: provider.unitType,
            vehicleModel: provider.vehicleModel,
            plateNumber: provider.plateNumber,
            coverageArea: provider.coverageArea,
            isOnline: true,
            lat: pt.lat,
            lng: pt.lng,
            ratingAvg,
            ratingCount: provider.ratingCount,
            rescuesCount: provider.rescuesCount,
            updatedAt: serverTimestamp(),
          })
        );
      }
      await Promise.all(writes);
    },
    [currentUserUid]
  );

  const handleForceSyncProviderGpsNow = useCallback(() => {
    if (!currentUserUid || !myProvider) return;
    setSyncingProviderGpsNow(true);
    const finishWithPoint = (pt: LatLngPoint) => {
      setProviderPoint(pt);
      setProviderFocusPoint(pt);
      lastGpsSyncRef.current = Date.now();
      void syncProviderCoordsToFirestore(myProvider, pt)
        .then(() => {
          setFeedback({
            type: 'success',
            text: 'تم تحديث موقع وحدة الإنقاذ المباشر على خريطة العميل بنجاح.',
          });
        })
        .catch(() => {})
        .finally(() => setSyncingProviderGpsNow(false));
    };

    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const { latitude, longitude } = pos.coords;
          if (isInsideEgyptBounds(latitude, longitude)) {
            finishWithPoint({ lat: latitude, lng: longitude });
          } else {
            finishWithPoint(providerPoint);
          }
        },
        () => finishWithPoint(providerPoint),
        { enableHighAccuracy: true, timeout: 7000, maximumAge: 5000 }
      );
    } else {
      finishWithPoint(providerPoint);
    }
  }, [currentUserUid, myProvider, providerPoint, syncProviderCoordsToFirestore]);

  const shouldTrackProviderGps = Boolean(
    currentUserUid &&
      myProvider &&
      myProvider.status === 'approved' &&
      myProvider.active &&
      (myProvider.isOnline || activeProviderJobs.length > 0)
  );

  useEffect(() => {
    if (!shouldTrackProviderGps || !myProvider) {
      if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.geolocation) return;

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        if (!isInsideEgyptBounds(latitude, longitude)) return;
        const pt = { lat: latitude, lng: longitude };
        setProviderPoint(pt);
        const now = Date.now();
        if (now - lastGpsSyncRef.current >= 10000) {
          lastGpsSyncRef.current = now;
          void syncProviderCoordsToFirestore(myProvider, pt);
        }
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 8000, timeout: 12000 }
    );

    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [shouldTrackProviderGps, myProvider, syncProviderCoordsToFirestore]);

  // Active customer request (if any)
  const activeCustomerRequest = useMemo(
    () =>
      myRequests.find(
        (r) =>
          r.status === 'pending_dispatch' ||
          r.status === 'quoted' ||
          r.status === 'dispatched' ||
          r.status === 'arrived' ||
          r.status === 'working'
      ) ?? null,
    [myRequests]
  );

  const isCustomerRoadsideLiveTracking = Boolean(
    activeCustomerRequest &&
      (activeCustomerRequest.status === 'dispatched' ||
        activeCustomerRequest.status === 'arrived' ||
        activeCustomerRequest.status === 'working')
  );

  const customerRoadsideLiveStage: RoadsideLiveStage | null = isCustomerRoadsideLiveTracking
    ? (activeCustomerRequest!.status as RoadsideLiveStage)
    : null;

  const matchedCustomerOnlineUnit = useMemo(() => {
    if (!activeCustomerRequest?.assignedProviderId) return null;
    return (
      onlineUnits.find((u) => u.providerUid === activeCustomerRequest.assignedProviderId) ?? null
    );
  }, [activeCustomerRequest?.assignedProviderId, onlineUnits]);

  const customerLiveProviderPoint = useMemo<LatLngPoint | null>(() => {
    if (!isCustomerRoadsideLiveTracking || !activeCustomerRequest) return null;
    if (
      activeCustomerRequest.providerLat !== 0 &&
      activeCustomerRequest.providerLng !== 0 &&
      isInsideEgyptBounds(activeCustomerRequest.providerLat, activeCustomerRequest.providerLng)
    ) {
      return {
        lat: activeCustomerRequest.providerLat,
        lng: activeCustomerRequest.providerLng,
      };
    }
    if (
      matchedCustomerOnlineUnit &&
      isInsideEgyptBounds(matchedCustomerOnlineUnit.lat, matchedCustomerOnlineUnit.lng)
    ) {
      return {
        lat: matchedCustomerOnlineUnit.lat,
        lng: matchedCustomerOnlineUnit.lng,
      };
    }
    return null;
  }, [isCustomerRoadsideLiveTracking, activeCustomerRequest, matchedCustomerOnlineUnit]);

  const customerProviderUpdatedAtMs = useMemo(() => {
    const reqTs = toTimestampMs(activeCustomerRequest?.updatedAt);
    const pinTs = toTimestampMs(matchedCustomerOnlineUnit?.updatedAt);
    return Math.max(reqTs, pinTs) || null;
  }, [activeCustomerRequest?.updatedAt, matchedCustomerOnlineUnit?.updatedAt]);

  const handleJumpToLiveUnitOnMap = useCallback(() => {
    if (customerLiveProviderPoint) {
      setFocusPoint({ ...customerLiveProviderPoint });
    }
    roadsideMapSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [customerLiveProviderPoint]);

  const unratedCompletedRequest = useMemo(
    () =>
      myRequests.find((r) => r.status === 'completed' && r.customerRating === 0) ?? null,
    [myRequests]
  );

  // Submit new roadside rescue request
  const handleSubmitRoadsideRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!currentUserUid) {
      onOpenAuth();
      return;
    }
    if (!breakdownPoint || !isInsideEgyptBounds(breakdownPoint.lat, breakdownPoint.lng)) {
      setFeedback({ type: 'error', text: 'يرجى تحديد موقع العطل على الخريطة أولاً.' });
      return;
    }
    const cleanPhone = customerPhone.trim();
    const cleanVehicle = vehicleInfo.trim();
    const cleanLocation = locationLabel.trim();
    if (cleanPhone.length < 7) {
      setFeedback({ type: 'error', text: 'يرجى إدخال رقم تليفون صحيح للتواصل السريع معك.' });
      return;
    }
    if (cleanVehicle.length < 2) {
      setFeedback({ type: 'error', text: 'يرجى كتابة نوع ولون السيارة (مثال: هيونداي النترا فضي).' });
      return;
    }
    if (cleanLocation.length < 2) {
      setFeedback({ type: 'error', text: 'يرجى كتابة وصف مختصر لموقعك أو أقرب علامة مميزة.' });
      return;
    }

    setSubmittingRequest(true);
    try {
      const requestNumber = generateRoadsideNumber();
      const createdRef = await addDoc(collection(db, 'roadsideRequests'), {
        requestNumber,
        customerId: currentUserUid,
        customerName: (userProfile?.fullName || currentUserEmail || 'عميل سند').slice(0, 120),
        customerPhone: cleanPhone.slice(0, 25),
        paymentMethod,
        serviceType,
        corridorLabel: corridorLabel.slice(0, 160),
        locationLat: breakdownPoint.lat,
        locationLng: breakdownPoint.lng,
        locationLabel: cleanLocation.slice(0, 300),
        towDestination: towDestination.trim().slice(0, 300),
        vehicleInfo: cleanVehicle.slice(0, 160),
        problemNotes: problemNotes.trim().slice(0, 500),
        ...(issuePhotoUrls.length > 0 ? { issuePhotoUrls: issuePhotoUrls.slice(0, 2) } : {}),
        status: 'pending_dispatch',
        providerNetPriceEgp: 0,
        appFeePercent: ROADSIDE_APP_FEE_PERCENT,
        appFeeAmountEgp: 0,
        customerTotalEgp: 0,
        assignedProviderId: '',
        assignedProviderName: '',
        assignedProviderPhone: '',
        assignedUnitInfo: '',
        providerLat: 0,
        providerLng: 0,
        dispatchedByUid: '',
        dispatchedByName: '',
        supervisorNote: '',
        supervisorSeen: false,
        providerSeen: false,
        customerNotified: true,
        cancellationReason: '',
        cancelledByRole: '',
        customerRating: 0,
        customerRatingNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const payOutcome = await finalizeServicePaymentAfterBooking({
        serviceType: 'roadside',
        requestId: createdRef.id,
        requestNumber,
        customerId: currentUserUid,
        customerName: (userProfile?.fullName || currentUserEmail || 'عميل سند').slice(0, 120),
        customerPhone: cleanPhone.slice(0, 25),
        customerEmail: currentUserEmail || userProfile?.email || '',
        customerAddress: cleanLocation.slice(0, 240),
        paymentMethod,
        amountEgp: 0,
        transferDraft,
      }).catch(() => ({} as { noticeAr?: string }));
      setTowDestination('');
      setProblemNotes('');
      setIssuePhotoUrls([]);
      setTransferDraft(DEFAULT_SERVICE_TRANSFER_DRAFT);
      setFeedback({
        type: 'success',
        text: `تم إرسال بلاغ الإنقاذ لغرفة عمليات سند فوراً! ${
          payOutcome.noticeAr || 'سيتم إرسال التسعيرة وتوجيه أقرب وحدة إنقاذ إليك خلال لحظات.'
        }`,
      });
    } catch {
      setFeedback({
        type: 'error',
        text: 'تعذر إرسال طلب الإنقاذ — تأكد من تسجيل الدخول وتفعيل الحساب ثم حاول مرة أخرى.',
      });
    } finally {
      setSubmittingRequest(false);
    }
  };

  // Customer confirms supervisor quote -> immediately dispatches rescue unit
  const handleConfirmQuote = async (req: RoadsideRequest) => {
    setActionBusyId(req.id);
    setFeedback(null);
    try {
      await updateDoc(doc(db, 'roadsideRequests', req.id), {
        status: 'dispatched',
        supervisorSeen: false,
        providerSeen: false,
        customerNotified: true,
        dispatchedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setFeedback({
        type: 'success',
        text: 'تم تأكيد الطلب بنجاح! وحدة الإنقاذ في طريقها إلى موقعك الآن.',
      });
    } catch {
      setFeedback({ type: 'error', text: 'تعذر تأكيد الطلب — يرجى المحاولة مرة أخرى.' });
    } finally {
      setActionBusyId(null);
    }
  };

  // Customer cancels request before arrival
  const handleCustomerCancel = async (req: RoadsideRequest) => {
    setActionBusyId(req.id);
    setFeedback(null);
    try {
      await updateDoc(doc(db, 'roadsideRequests', req.id), {
        status: 'cancelled',
        cancellationReason: (cancelReason.trim() || 'تم الإلغاء بناءً على طلب العميل').slice(0, 250),
        cancelledByRole: 'customer',
        supervisorSeen: false,
        cancelledAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setCancelTargetId(null);
      setCancelReason('');
      setFeedback({ type: 'info', text: 'تم إلغاء طلب الإنقاذ.' });
    } catch {
      setFeedback({ type: 'error', text: 'تعذر إلغاء الطلب في هذه المرحلة.' });
    } finally {
      setActionBusyId(null);
    }
  };

  // Customer rates completed rescue
  const handleSubmitRating = async (req: RoadsideRequest) => {
    setActionBusyId(req.id);
    try {
      await updateDoc(doc(db, 'roadsideRequests', req.id), {
        customerRating: ratingStars,
        customerRatingNote: ratingNote.trim().slice(0, 300),
        updatedAt: serverTimestamp(),
      });
      setRatingTargetId(null);
      setRatingNote('');
      setFeedback({ type: 'success', text: 'شكراً لتقييمك! يساعدنا تقييمك في الحفاظ على أعلى سرعة وجودة للإنقاذ.' });
    } catch {
      setFeedback({ type: 'error', text: 'تعذر حفظ التقييم حالياً.' });
    } finally {
      setActionBusyId(null);
    }
  };

  // Provider registration / resubmission
  const handleRegisterProvider = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!currentUserUid) {
      onOpenAuth();
      return;
    }
    if (
      regName.trim().length < 2 ||
      regPhone.trim().length < 7 ||
      regVehicleModel.trim().length < 2 ||
      regPlateNumber.trim().length < 2 ||
      regCoverageArea.trim().length < 2
    ) {
      setFeedback({ type: 'error', text: 'يرجى استكمال جميع بيانات الوحدة (الاسم، الهاتف، نوع الونش/السيارة، رقم اللوحة، نطاق التغطية).' });
      return;
    }

    setSubmittingProvider(true);
    try {
      const safeCoords = isInsideEgyptBounds(providerPoint.lat, providerPoint.lng)
        ? providerPoint
        : MATROUH_DEFAULT_CENTER;

      if (myProvider && myProvider.status === 'rejected') {
        await updateDoc(doc(db, 'roadsideProviders', currentUserUid), {
          providerName: regName.trim().slice(0, 120),
          providerPhone: regPhone.trim().slice(0, 25),
          unitType: regUnitType,
          vehicleModel: regVehicleModel.trim().slice(0, 120),
          plateNumber: regPlateNumber.trim().slice(0, 32),
          coverageArea: regCoverageArea.trim().slice(0, 160),
          notes: regNotes.trim().slice(0, 400),
          status: 'pending',
          active: false,
          isOnline: false,
          rejectionReason: '',
          approvedByUid: '',
          approvedByName: '',
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'roadsideProviders', currentUserUid), {
          ownerUid: currentUserUid,
          email: (currentUserEmail || '').slice(0, 160),
          providerName: regName.trim().slice(0, 120),
          providerPhone: regPhone.trim().slice(0, 25),
          unitType: regUnitType,
          vehicleModel: regVehicleModel.trim().slice(0, 120),
          plateNumber: regPlateNumber.trim().slice(0, 32),
          coverageArea: regCoverageArea.trim().slice(0, 160),
          notes: regNotes.trim().slice(0, 400),
          status: 'pending',
          active: false,
          isOnline: false,
          lat: safeCoords.lat,
          lng: safeCoords.lng,
          rejectionReason: '',
          approvedByUid: '',
          approvedByName: '',
          ratingSum: 0,
          ratingCount: 0,
          rescuesCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setFeedback({
        type: 'success',
        text: 'تم إرسال طلب انضمام وحدتك للإشراف بنجاح! بمجرد الموافقة ستتمكن من تفعيل الوردية والظهور على الخريطة.',
      });
    } catch {
      setFeedback({
        type: 'error',
        text: 'تعذر إرسال طلب الانضمام — تأكد من تفعيل حسابك ثم حاول مرة أخرى.',
      });
    } finally {
      setSubmittingProvider(false);
    }
  };

  // Approved provider toggles Shift ON / OFF
  const handleToggleProviderShift = async () => {
    if (!currentUserUid || !myProvider || myProvider.status !== 'approved' || !myProvider.active) return;
    setShiftBusy(true);
    setFeedback(null);
    const nextOnline = !myProvider.isOnline;

    try {
      if (nextOnline) {
        const coords = isInsideEgyptBounds(providerPoint.lat, providerPoint.lng)
          ? providerPoint
          : MATROUH_DEFAULT_CENTER;
        const ratingAvg =
          myProvider.ratingCount > 0
            ? Math.round((myProvider.ratingSum / myProvider.ratingCount) * 10) / 10
            : 0;
        await Promise.all([
          updateDoc(doc(db, 'roadsideProviders', currentUserUid), {
            isOnline: true,
            lat: coords.lat,
            lng: coords.lng,
            lastLocationAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }),
          setDoc(doc(db, 'roadsideMapPins', currentUserUid), {
            providerUid: currentUserUid,
            providerName: myProvider.providerName,
            unitType: myProvider.unitType,
            vehicleModel: myProvider.vehicleModel,
            plateNumber: myProvider.plateNumber,
            coverageArea: myProvider.coverageArea,
            isOnline: true,
            lat: coords.lat,
            lng: coords.lng,
            ratingAvg,
            ratingCount: myProvider.ratingCount,
            rescuesCount: myProvider.rescuesCount,
            updatedAt: serverTimestamp(),
          }),
        ]);
        setFeedback({
          type: 'success',
          text: 'الوردية مفعّلة الآن! وحدتك ظاهرة على خريطة سند إنقاذ طريق وجاهزة لاستقبال التوجيهات.',
        });
      } else {
        await Promise.all([
          updateDoc(doc(db, 'roadsideProviders', currentUserUid), {
            isOnline: false,
            updatedAt: serverTimestamp(),
          }),
          deleteDoc(doc(db, 'roadsideMapPins', currentUserUid)).catch(() => {}),
        ]);
        setFeedback({
          type: 'info',
          text: 'تم إغلاق الوردية وإخفاء وحدتك من خريطة الوحدات المتاحة.',
        });
      }
    } catch {
      setFeedback({ type: 'error', text: 'تعذر تحديث حالة الوردية — حاول مرة أخرى.' });
    } finally {
      setShiftBusy(false);
    }
  };

  // Approved provider progresses rescue status
  const handleProviderAdvanceStage = async (
    job: RoadsideRequest,
    nextStatus: 'arrived' | 'working' | 'completed'
  ) => {
    if (!currentUserUid || !myProvider) return;
    setActionBusyId(job.id);
    setFeedback(null);
    try {
      const payload: Record<string, unknown> = {
        status: nextStatus,
        providerSeen: true,
        customerNotified: false,
        updatedAt: serverTimestamp(),
      };
      if (isInsideEgyptBounds(providerPoint.lat, providerPoint.lng)) {
        payload.providerLat = providerPoint.lat;
        payload.providerLng = providerPoint.lng;
      }
      if (nextStatus === 'arrived') payload.arrivedAt = serverTimestamp();
      if (nextStatus === 'working') payload.workingAt = serverTimestamp();
      if (nextStatus === 'completed') payload.completedAt = serverTimestamp();

      await updateDoc(doc(db, 'roadsideRequests', job.id), payload);

      if (nextStatus === 'completed') {
        await updateDoc(doc(db, 'roadsideProviders', currentUserUid), {
          rescuesCount: (myProvider.rescuesCount || 0) + 1,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }

      setFeedback({
        type: 'success',
        text:
          nextStatus === 'arrived'
            ? 'تم تحديث الحالة إلى «وصلت لموقع السيارة» وإشعار العميل.'
            : nextStatus === 'working'
              ? 'تم تحديث الحالة إلى «جاري تنفيذ الإنقاذ / السحب».'
              : 'تم إتمام عملية الإنقاذ بنجاح! يعطيك العافية.',
      });
    } catch {
      setFeedback({ type: 'error', text: 'تعذر تحديث حالة الإنقاذ — حاول مرة أخرى.' });
    } finally {
      setActionBusyId(null);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-6 py-5 sm:py-7 space-y-5">
      {/* Compact Hero Header */}
      <div className="rounded-3xl bg-[#13202C] text-white p-5 sm:p-6 shadow-lg border border-white/10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-extrabold text-amber-300">
              <Truck className="w-4 h-4" />
              <span>سند إنقاذ طريق · أوناش وطوارئ طرق 24/7</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              أقرب ونش إنقاذ أو فني طريق يصل لموقعك فوراً
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              تغطية لمطروح وطريق إسكندرية - مطروح، الساحل الشمالي والعلمين، طريق الضبعة، سيوة، والسلوم — سحب أوناش، تغيير كاوتش، شحن بطارية، بنزين طوارئ، وميكانيكا وكهرباء متنقلة.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onBackToStore}
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white transition-colors cursor-pointer"
            >
              العودة للمتجر
            </button>
          </div>
        </div>

        {/* Mode Switcher Tabs */}
        <div className="mt-5 grid grid-cols-2 gap-2 p-1 rounded-2xl bg-white/10 max-w-xl">
          <button
            type="button"
            onClick={() => setActiveTab('request')}
            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
              activeTab === 'request'
                ? 'bg-[#C86D24] text-white shadow'
                : 'text-slate-200 hover:bg-white/10'
            }`}
          >
            <ShieldAlert className="w-4 h-4" />
            <span>طلب إنقاذ فوري</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('provider')}
            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
              activeTab === 'provider'
                ? 'bg-[#C86D24] text-white shadow'
                : 'text-slate-200 hover:bg-white/10'
            }`}
          >
            <Truck className="w-4 h-4" />
            <span>انضم كصاحب ونش / فني</span>
          </button>
        </div>
      </div>

      {/* Emergency Life-Safety Disclaimer (Google Maps AUP Compliance) */}
      <div className="rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-950">
        <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <span className="font-extrabold">تنبيه سلامة مهم:</span> خدمة «سند إنقاذ طريق» مخصصة لأعطال السيارات التجارية وسحب الأوناش فقط. في حالات الحوادث المرورية أو الإصابات أو الحرائق لا قدر الله، يرجى الاتصال فوراً بأرقام الطوارئ الرسمية في مصر:{' '}
          <span className="font-mono-nums font-extrabold">122</span> (النجدة) ·{' '}
          <span className="font-mono-nums font-extrabold">123</span> (الإسعاف) ·{' '}
          <span className="font-mono-nums font-extrabold">01221110000</span> (إغاثة الطرق السريعة).
        </p>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`rounded-2xl border px-4 py-3 text-xs sm:text-sm font-bold flex items-center justify-between gap-3 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : feedback.type === 'error'
                ? 'bg-rose-50 border-rose-200 text-rose-900'
                : 'bg-sky-50 border-sky-200 text-sky-900'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs underline shrink-0 cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      )}

      {/* ==================== TAB 1: CUSTOMER REQUEST ==================== */}
      {activeTab === 'request' && (
        <div className="space-y-5">
          {/* Active Rescue Live Tracker Card */}
          {activeCustomerRequest && (
            <div className="rounded-3xl bg-white border-2 border-[#C86D24]/30 shadow-md p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-lg bg-[#13202C] text-white text-xs font-mono-nums font-extrabold">
                    {activeCustomerRequest.requestNumber}
                  </span>
                  <span className="text-sm font-extrabold text-[#13202C]">
                    {ROADSIDE_SERVICE_META[activeCustomerRequest.serviceType]?.label}
                  </span>
                </div>
                {activeCustomerRequest.customerTotalEgp > 0 && (
                  <div className="px-3 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-extrabold font-mono-nums">
                    الإجمالي المطلوب: {activeCustomerRequest.customerTotalEgp.toLocaleString('ar-EG')} ج.م
                  </div>
                )}
              </div>

              <SanadRoadsideStatusIndicator
                request={activeCustomerRequest}
                viewerRole="customer"
              />

              <ServicePaymentStatusBadge
                serviceType="roadside"
                requestId={activeCustomerRequest.id}
                requestNumber={activeCustomerRequest.requestNumber}
                paymentMethod={activeCustomerRequest.paymentMethod}
                amountEgp={activeCustomerRequest.customerTotalEgp}
                customerId={activeCustomerRequest.customerId}
                customerName={activeCustomerRequest.customerName}
                customerPhone={activeCustomerRequest.customerPhone}
                customerEmail={currentUserEmail || userProfile?.email || ''}
                customerAddress={activeCustomerRequest.locationLabel}
              />

              {/* Assigned Unit & Breakdown Summary */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 space-y-1.5">
                  <div className="font-extrabold text-[#13202C]">بيانات البلاغ</div>
                  <div className="text-slate-700">
                    <span className="font-bold">الطريق / المنطقة:</span> {activeCustomerRequest.corridorLabel}
                  </div>
                  <div className="text-slate-700">
                    <span className="font-bold">الموقع:</span> {activeCustomerRequest.locationLabel}
                  </div>
                  <div className="text-slate-700">
                    <span className="font-bold">السيارة:</span> {activeCustomerRequest.vehicleInfo}
                  </div>
                  {activeCustomerRequest.towDestination && (
                    <div className="text-slate-700">
                      <span className="font-bold">وجهة السحب:</span> {activeCustomerRequest.towDestination}
                    </div>
                  )}
                  {activeCustomerRequest.supervisorNote && (
                    <div className="text-sky-900 bg-sky-50 border border-sky-200 rounded-xl px-2.5 py-1.5 font-semibold">
                      ملاحظة غرفة العمليات: {activeCustomerRequest.supervisorNote}
                    </div>
                  )}
                  <IssuePhotosGallery
                    photos={activeCustomerRequest.issuePhotoUrls}
                    title="صور العطل المرفقة"
                    compact
                  />
                </div>

                {activeCustomerRequest.assignedProviderName ? (
                  <div className="rounded-2xl bg-amber-50/70 border border-amber-200 p-3.5 space-y-2">
                    <div className="font-extrabold text-[#13202C] flex items-center gap-1.5">
                      <Truck className="w-4 h-4 text-[#C86D24]" />
                      <span>وحدة الإنقاذ المخصّصة لك</span>
                    </div>
                    <div className="text-sm font-extrabold text-[#13202C]">
                      {activeCustomerRequest.assignedProviderName}
                    </div>
                    {activeCustomerRequest.assignedUnitInfo && (
                      <div className="text-slate-700 font-semibold">
                        {activeCustomerRequest.assignedUnitInfo}
                      </div>
                    )}

                    {/* Live Google Maps Rescue Unit Tracking Bar (after booking confirmation) */}
                    {isCustomerRoadsideLiveTracking && (
                      <div className="rounded-xl bg-[#13202C] text-white px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <Radio className="w-4 h-4 text-emerald-400 animate-pulse shrink-0" />
                          <div className="min-w-0">
                            <div className="text-[11px] font-extrabold text-amber-300">
                              تتبع وحدة الإنقاذ المباشر على Google Maps
                            </div>
                            <div className="text-[11px] text-slate-200 font-mono-nums">
                              {customerLiveProviderPoint ? (
                                providerApproachRoute ? (
                                  <>
                                    يبعد عنك <strong>{providerApproachRoute.distanceKm.toFixed(1)} كم</strong> ·
                                    الوصول خلال ~<strong>{providerApproachRoute.durationMin} دقيقة</strong>
                                  </>
                                ) : (
                                  'موقع وحدة الإنقاذ ظاهر مباشرة على الخريطة بالأسفل'
                                )
                              ) : (
                                'جاري التقاط إشارة GPS المباشرة من وحدة الإنقاذ...'
                              )}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={handleJumpToLiveUnitOnMap}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#13202C] text-[11px] font-extrabold cursor-pointer shrink-0 transition-colors"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          <span>تتبع على الخريطة</span>
                        </button>
                      </div>
                    )}

                    {activeCustomerRequest.assignedProviderPhone && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <a
                          href={`tel:${activeCustomerRequest.assignedProviderPhone}`}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#13202C] text-white text-xs font-extrabold hover:bg-slate-800"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>اتصال مباشر</span>
                        </a>
                        <a
                          href={`https://wa.me/${normalizeEgyptPhoneForWhatsApp(activeCustomerRequest.assignedProviderPhone)}?text=${encodeURIComponent(
                            `مرحباً، أنا عميل سند إنقاذ طريق بخصوص البلاغ رقم ${activeCustomerRequest.requestNumber} — موقعي: ${activeCustomerRequest.locationLabel}`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-extrabold hover:bg-emerald-700"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>واتساب</span>
                        </a>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-2xl bg-slate-50 border border-dashed border-slate-300 p-3.5 flex items-center gap-2.5 text-slate-600">
                    <Clock className="w-5 h-5 text-amber-600 shrink-0" />
                    <span>جاري تعيين أقرب ونش أو فني إنقاذ وإرسال التسعيرة إليك فوراً.</span>
                  </div>
                )}
              </div>

              {/* Quote Approval & Cancel Actions */}
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                {activeCustomerRequest.status === 'quoted' && (
                  <button
                    type="button"
                    disabled={actionBusyId === activeCustomerRequest.id}
                    onClick={() => void handleConfirmQuote(activeCustomerRequest)}
                    className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-extrabold shadow-sm cursor-pointer disabled:opacity-60"
                  >
                    {actionBusyId === activeCustomerRequest.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4" />
                    )}
                    <span>
                      تأكيد الطلب ({activeCustomerRequest.customerTotalEgp.toLocaleString('ar-EG')} ج.م) وانطلاق الوحدة الآن
                    </span>
                  </button>
                )}

                {(activeCustomerRequest.status === 'pending_dispatch' ||
                  activeCustomerRequest.status === 'quoted' ||
                  activeCustomerRequest.status === 'dispatched') && (
                  <button
                    type="button"
                    onClick={() =>
                      setCancelTargetId(
                        cancelTargetId === activeCustomerRequest.id ? null : activeCustomerRequest.id
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-extrabold cursor-pointer"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>إلغاء الطلب</span>
                  </button>
                )}
              </div>

              {cancelTargetId === activeCustomerRequest.id && (
                <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-3 space-y-2">
                  <input
                    type="text"
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="سبب الإلغاء (اختياري)..."
                    className="w-full px-3 py-2 rounded-xl border border-rose-200 bg-white text-xs text-[#13202C] focus:outline-none focus:border-rose-400"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={actionBusyId === activeCustomerRequest.id}
                      onClick={() => void handleCustomerCancel(activeCustomerRequest)}
                      className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                    >
                      تأكيد الإلغاء
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCancelTargetId(null);
                        setCancelReason('');
                      }}
                      className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
                    >
                      تراجع
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Unrated Completed Rescue Prompt */}
          {unratedCompletedRequest && (
            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs sm:text-sm font-extrabold text-emerald-950">
                  تم إنقاذ سيارتك بنجاح ({unratedCompletedRequest.requestNumber}) — قيّم سرعة وجودة وحدة الإنقاذ
                </div>
                {ratingTargetId !== unratedCompletedRequest.id && (
                  <button
                    type="button"
                    onClick={() => {
                      setRatingTargetId(unratedCompletedRequest.id);
                      setRatingStars(5);
                      setRatingNote('');
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-extrabold cursor-pointer"
                  >
                    تقييم الخدمة الآن
                  </button>
                )}
              </div>
              {ratingTargetId === unratedCompletedRequest.id && (
                <div className="space-y-2.5 pt-1">
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRatingStars(star)}
                        className="p-1 cursor-pointer"
                        aria-label={`${star} نجوم`}
                      >
                        <Star
                          className={`w-6 h-6 ${
                            star <= ratingStars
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
                    placeholder="ملاحظة مختصرة عن الخدمة (اختياري)..."
                    className="w-full px-3 py-2 rounded-xl border border-emerald-200 bg-white text-xs text-[#13202C]"
                  />
                  <button
                    type="button"
                    disabled={actionBusyId === unratedCompletedRequest.id}
                    onClick={() => void handleSubmitRating(unratedCompletedRequest)}
                    className="px-4 py-2 rounded-xl bg-[#13202C] text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                  >
                    إرسال التقييم
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Map + Request Form Two-Column Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Map Column */}
            <div ref={roadsideMapSectionRef} className="lg:col-span-7 space-y-3">
              <SanadRoadsideMap
                onlineUnits={onlineUnits}
                selectedUnitId={selectedUnit?.providerUid ?? null}
                onSelectUnit={setSelectedUnit}
                breakdownPoint={
                  activeCustomerRequest
                    ? {
                        lat: activeCustomerRequest.locationLat,
                        lng: activeCustomerRequest.locationLng,
                      }
                    : breakdownPoint
                }
                activeProviderPoint={customerLiveProviderPoint}
                activeProviderLabel={
                  activeCustomerRequest?.assignedProviderName || 'وحدة الإنقاذ المتجهة إليك'
                }
                activeProviderUnitInfo={activeCustomerRequest?.assignedUnitInfo || ''}
                activeProviderUpdatedAtMs={customerProviderUpdatedAtMs}
                liveTrackingActive={isCustomerRoadsideLiveTracking}
                liveTrackingStage={customerRoadsideLiveStage}
                onProviderRouteComputed={setProviderApproachRoute}
                pickMode="breakdown"
                onMapPickPoint={(pt, lbl) => {
                  setBreakdownPoint(pt);
                  setLocationLabel(lbl);
                }}
                onOutOfEgyptAttempt={() =>
                  setFeedback({
                    type: 'info',
                    text: 'يرجى تحديد نقطة داخل نطاق طرق ومحافظات مصر.',
                  })
                }
                focusPoint={focusPoint}
                onRequestLocateMe={() => locateViaGps('customer')}
                locatingUser={locatingUser}
              />

              {/* Nearby Online Units Compact Strip */}
              {onlineUnits.length > 0 && (
                <div className="rounded-2xl bg-white border border-slate-200 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-extrabold text-[#13202C]">
                      وحدات الإنقاذ والأوناش المتاحة حالياً ({onlineUnits.length})
                    </span>
                    <span className="text-[11px] text-slate-500">اضغط لعرض الموقع على الخريطة</span>
                  </div>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {onlineUnits.slice(0, 8).map((u) => {
                      const dist =
                        breakdownPoint
                          ? haversineDistanceKm(breakdownPoint, { lat: u.lat, lng: u.lng })
                          : null;
                      return (
                        <button
                          key={u.providerUid}
                          type="button"
                          onClick={() => {
                            setSelectedUnit(u);
                            setFocusPoint({ lat: u.lat, lng: u.lng });
                          }}
                          className={`shrink-0 text-start px-3 py-2 rounded-xl border transition-all cursor-pointer ${
                            selectedUnit?.providerUid === u.providerUid
                              ? 'bg-amber-50 border-[#C86D24]'
                              : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <div className="text-xs font-extrabold text-[#13202C]">{u.providerName}</div>
                          <div className="text-[11px] text-slate-600">
                            {ROADSIDE_PROVIDER_TYPE_META[u.unitType]?.label}
                            {dist !== null ? ` · ~${dist.toFixed(1)} كم` : ''}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Emergency Dispatch Form Column */}
            <form
              onSubmit={(e) => void handleSubmitRoadsideRequest(e)}
              className="lg:col-span-5 rounded-3xl bg-white border border-slate-200 shadow-sm p-4 sm:p-5 space-y-4"
            >
              <div>
                <h2 className="text-base font-extrabold text-[#13202C]">
                  اطلب ونش إنقاذ أو مساعدة على الطريق
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  اختر نوع العطل وحدد موقعك وسنرد عليك فوراً بالتسعيرة وتوجيه أقرب وحدة إنقاذ.
                </p>
              </div>

              {/* 6 Service Cards */}
              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-[#13202C]">نوع الخدمة المطلوبة</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2">
                  {(Object.keys(ROADSIDE_SERVICE_META) as RoadsideServiceType[]).map((key) => {
                    const meta = ROADSIDE_SERVICE_META[key];
                    const Icon = SERVICE_ICONS[key];
                    const selected = serviceType === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setServiceType(key)}
                        className={`p-2.5 rounded-xl border text-start transition-all cursor-pointer flex items-center gap-2 ${
                          selected
                            ? 'bg-[#13202C] text-white border-[#13202C] shadow-xs'
                            : 'bg-slate-50 text-[#13202C] border-slate-200 hover:border-[#C86D24]/60'
                        }`}
                      >
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            selected ? 'text-amber-400' : 'text-[#C86D24]'
                          }`}
                        />
                        <span className="text-xs font-extrabold leading-tight">{meta.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-slate-500">
                  {ROADSIDE_SERVICE_META[serviceType].description}
                </p>
              </div>

              {/* Corridor Selector */}
              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-[#13202C]">الطريق / النطاق الجغرافي</label>
                <select
                  value={corridorLabel}
                  onChange={(e) => setCorridorLabel(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm font-semibold text-[#13202C] focus:outline-none focus:border-[#C86D24] focus:bg-white"
                >
                  {ROADSIDE_CORRIDORS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              {/* Location Landmark Label */}
              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-[#13202C]">
                  وصف مكان العطل / الكيلو أو أقرب علامة
                </label>
                <input
                  type="text"
                  required
                  value={locationLabel}
                  onChange={(e) => setLocationLabel(e.target.value)}
                  placeholder="مثال: طريق الساحل الكيلو 180 أمام بوابة..."
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm text-[#13202C] focus:outline-none focus:border-[#C86D24] focus:bg-white"
                />
              </div>

              {/* Tow Destination (prominent for winch) */}
              {serviceType === 'winch_tow' && (
                <div className="space-y-1.5">
                  <label className="text-xs font-extrabold text-[#13202C]">
                    الوجهة المطلوب سحب السيارة إليها
                  </label>
                  <input
                    type="text"
                    value={towDestination}
                    onChange={(e) => setTowDestination(e.target.value)}
                    placeholder="مثال: المنطقة الصناعية بمطروح أو التوكيل بالإسكندرية"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm text-[#13202C] focus:outline-none focus:border-[#C86D24] focus:bg-white"
                  />
                </div>
              )}

              {/* Vehicle Info & Phone */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-extrabold text-[#13202C]">نوع ولون السيارة</label>
                  <input
                    type="text"
                    required
                    value={vehicleInfo}
                    onChange={(e) => setVehicleInfo(e.target.value)}
                    placeholder="مثال: نيسان صني فضي"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm text-[#13202C] focus:outline-none focus:border-[#C86D24] focus:bg-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-extrabold text-[#13202C]">رقم تليفون للتواصل</label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="01xxxxxxxxx"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm font-mono-nums text-[#13202C] focus:outline-none focus:border-[#C86D24] focus:bg-white"
                  />
                </div>
              </div>

              {/* Problem Notes */}
              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-[#13202C]">
                  تفاصيل إضافية عن العطل (اختياري)
                </label>
                <textarea
                  rows={2}
                  value={problemNotes}
                  onChange={(e) => setProblemNotes(e.target.value)}
                  placeholder="مثال: العربية مبطلة تماماً / مقاس الكاوتش 16 / نوع البنزين 92..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm text-[#13202C] focus:outline-none focus:border-[#C86D24] focus:bg-white resize-none"
                />
              </div>

              {/* Optional Breakdown / Vehicle Photos (up to 2) */}
              <IssuePhotosPicker
                photos={issuePhotoUrls}
                onChange={setIssuePhotoUrls}
                label="صور السيارة أو العطل على الطريق (اختياري — حتى صورتين)"
                helperText="صوّر وضع السيارة أو الإطار أو العطل لتساعد غرفة العمليات والونش في سرعة التسعير وتجهيز المعدات المناسبة."
              />

              <ServicePaymentSelector
                paymentMethod={paymentMethod}
                onChangePaymentMethod={setPaymentMethod}
                transferState={transferDraft}
                onChangeTransferState={setTransferDraft}
                amountEgp={0}
                label="طريقة السداد المفضلة"
              />

              {!currentUserUid ? (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="w-full py-3 rounded-xl bg-[#C86D24] hover:bg-[#b05c1c] text-white text-sm font-extrabold shadow-sm cursor-pointer"
                >
                  سجّل دخولك لإرسال طلب الإنقاذ فوراً
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={submittingRequest || Boolean(activeCustomerRequest)}
                  className="w-full py-3.5 rounded-xl bg-[#C86D24] hover:bg-[#b05c1c] text-white text-sm font-extrabold shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55"
                >
                  {submittingRequest ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  <span>
                    {activeCustomerRequest
                      ? 'لديك طلب إنقاذ نشط حالياً بالأعلى'
                      : 'إرسال طلب الإنقاذ الآن'}
                  </span>
                </button>
              )}
            </form>
          </div>

          {/* Customer Past Requests History */}
          {myRequests.length > 0 && (
            <div className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-5 space-y-3">
              <h3 className="text-sm font-extrabold text-[#13202C]">
                سجل طلبات سند إنقاذ طريق ({myRequests.length})
              </h3>
              <div className="divide-y divide-slate-100">
                {myRequests.slice(0, 10).map((r) => {
                  const meta = ROADSIDE_STATUS_META[r.status];
                  return (
                    <div
                      key={r.id}
                      className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono-nums font-extrabold text-[#13202C]">
                            {r.requestNumber}
                          </span>
                          <span className="font-bold text-slate-700">
                            {ROADSIDE_SERVICE_META[r.serviceType]?.shortLabel}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${meta.bgClass} ${meta.textClass}`}
                          >
                            {meta.label}
                          </span>
                        </div>
                        <div className="text-slate-500 truncate">
                          {r.corridorLabel} · {r.vehicleInfo}
                        </div>
                      </div>
                      {r.customerTotalEgp > 0 && (
                        <div className="font-mono-nums font-extrabold text-[#13202C]">
                          {r.customerTotalEgp.toLocaleString('ar-EG')} ج.م
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 2: PROVIDER ONBOARDING & SHIFT COCKPIT ==================== */}
      {activeTab === 'provider' && (
        <div className="space-y-5">
          {!currentUserUid ? (
            <div className="rounded-3xl bg-white border border-slate-200 p-8 text-center space-y-3">
              <Truck className="w-10 h-10 text-[#C86D24] mx-auto" />
              <h2 className="text-lg font-extrabold text-[#13202C]">
                انضم كصاحب ونش إنقاذ أو فني طوارئ طرق
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto">
                سجّل وحدتك مرة واحدة وبعد موافقة الإشراف يمكنك تفعيل الوردية والظهور على الخريطة واستلام طلبات الإنقاذ بنسبة 100% من تسعيرتك بدون أي خصم.
              </p>
              <button
                type="button"
                onClick={onOpenAuth}
                className="px-6 py-3 rounded-xl bg-[#13202C] hover:bg-slate-800 text-white text-sm font-extrabold cursor-pointer"
              >
                تسجيل الدخول للمتابعة
              </button>
            </div>
          ) : loadingProvider ? (
            <div className="rounded-3xl bg-white border border-slate-200 p-10 flex items-center justify-center gap-2 text-sm font-bold text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin text-[#C86D24]" />
              <span>جاري تحميل بيانات وحدة الإنقاذ...</span>
            </div>
          ) : myProvider && myProvider.status === 'pending' ? (
            <div className="rounded-3xl bg-amber-50 border border-amber-200 p-6 text-center space-y-2.5">
              <Clock className="w-10 h-10 text-amber-600 mx-auto" />
              <h2 className="text-base sm:text-lg font-extrabold text-amber-950">
                طلب انضمام وحدتك قيد مراجعة الإشراف
              </h2>
              <p className="text-xs sm:text-sm text-amber-900 max-w-lg mx-auto">
                تم استلام بيانات {myProvider.vehicleModel} ({myProvider.plateNumber}). فور اعتماد الطلب من المشرفين ستتمكن من تفعيل الوردية والظهور مباشرة على الخريطة.
              </p>
            </div>
          ) : myProvider && myProvider.status === 'suspended' ? (
            <div className="rounded-3xl bg-rose-50 border border-rose-200 p-6 text-center space-y-2">
              <XCircle className="w-10 h-10 text-rose-600 mx-auto" />
              <h2 className="text-base font-extrabold text-rose-950">
                تم إيقاف حساب وحدة الإنقاذ مؤقتاً
              </h2>
              <p className="text-xs text-rose-800">
                {myProvider.rejectionReason || 'يرجى التواصل مع إدارة سند لمراجعة حالة الوحدة.'}
              </p>
            </div>
          ) : myProvider && myProvider.status === 'approved' && myProvider.active ? (
            /* APPROVED PROVIDER LIVE SHIFT COCKPIT */
            <div className="space-y-5">
              {/* Shift Control Header Card */}
              <div className="rounded-3xl bg-white border border-slate-200 shadow-sm p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-700">
                    <ShieldCheck className="w-4 h-4" />
                    <span>وحدة إنقاذ معتمدة في سند</span>
                  </div>
                  <h2 className="text-lg font-extrabold text-[#13202C]">
                    {myProvider.providerName} · {ROADSIDE_PROVIDER_TYPE_META[myProvider.unitType]?.label}
                  </h2>
                  <p className="text-xs text-slate-600">
                    {myProvider.vehicleModel} · لوحة: {myProvider.plateNumber} · إجمالي عمليات الإنقاذ:{' '}
                    <span className="font-mono-nums font-extrabold text-[#13202C]">
                      {myProvider.rescuesCount}
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={shiftBusy}
                    onClick={() => void handleToggleProviderShift()}
                    className={`inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl text-sm font-extrabold shadow-sm transition-all cursor-pointer disabled:opacity-60 ${
                      myProvider.isOnline
                        ? 'bg-rose-600 hover:bg-rose-700 text-white'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    }`}
                  >
                    {shiftBusy ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Power className="w-4 h-4" />
                    )}
                    <span>
                      {myProvider.isOnline
                        ? 'إغلاق الوردية (إخفاء من الخريطة)'
                        : 'تفعيل الوردية (الظهور على الخريطة)'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Active Assigned Rescue Jobs */}
              {activeProviderJobs.length > 0 && (
                <div className="space-y-4">
                  <h3 className="text-base font-extrabold text-[#13202C]">
                    عمليات الإنقاذ المكلّف بها الآن ({activeProviderJobs.length})
                  </h3>
                  {activeProviderJobs.map((job) => (
                    <div
                      key={job.id}
                      className="rounded-3xl bg-white border-2 border-[#C86D24]/40 shadow-md p-4 sm:p-5 space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-1 rounded-lg bg-[#13202C] text-white text-xs font-mono-nums font-extrabold">
                            {job.requestNumber}
                          </span>
                          <span className="text-sm font-extrabold text-[#13202C]">
                            {ROADSIDE_SERVICE_META[job.serviceType]?.label}
                          </span>
                        </div>
                        <div className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs sm:text-sm font-extrabold font-mono-nums">
                          صافي مستحقك (100%): {job.providerNetPriceEgp.toLocaleString('ar-EG')} ج.م
                        </div>
                      </div>

                      <SanadRoadsideStatusIndicator request={job} viewerRole="provider" />

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs bg-slate-50 rounded-2xl p-3.5 border border-slate-200">
                        <div className="space-y-1">
                          <div>
                            <span className="font-bold text-slate-500">العميل:</span>{' '}
                            <span className="font-extrabold text-[#13202C]">{job.customerName}</span>
                          </div>
                          <div>
                            <span className="font-bold text-slate-500">السيارة:</span>{' '}
                            <span className="font-bold text-[#13202C]">{job.vehicleInfo}</span>
                          </div>
                          <div>
                            <span className="font-bold text-slate-500">الطريق:</span>{' '}
                            <span className="text-slate-700">{job.corridorLabel}</span>
                          </div>
                        </div>
                        <div className="space-y-1">
                          <div>
                            <span className="font-bold text-slate-500">الموقع:</span>{' '}
                            <span className="text-slate-700">{job.locationLabel}</span>
                          </div>
                          {job.towDestination && (
                            <div>
                              <span className="font-bold text-slate-500">وجهة السحب:</span>{' '}
                              <span className="font-bold text-[#C86D24]">{job.towDestination}</span>
                            </div>
                          )}
                          {job.problemNotes && (
                            <div>
                              <span className="font-bold text-slate-500">ملاحظة العطل:</span>{' '}
                              <span className="text-slate-700">{job.problemNotes}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div>
                        <ProviderCollectionBadge
                          paymentMethod={job.paymentMethod}
                          amountEgp={job.customerTotalEgp}
                          serviceType="roadside"
                          requestId={job.id}
                        />
                      </div>

                      {/* Attached Breakdown Photos for Winch/Technician */}
                      <IssuePhotosGallery
                        photos={job.issuePhotoUrls}
                        title="صور السيارة / العطل المرفقة من العميل"
                      />

                      {/* Live GPS Broadcast Status for Rescue Unit */}
                      <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 text-emerald-950 font-bold">
                          <Radio className="w-4 h-4 text-emerald-600 animate-pulse shrink-0" />
                          <span>بث موقع وحدتك المباشر (GPS) ظاهر للعميل على الخريطة</span>
                        </div>
                        <button
                          type="button"
                          disabled={syncingProviderGpsNow}
                          onClick={handleForceSyncProviderGpsNow}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold cursor-pointer disabled:opacity-60"
                        >
                          {syncingProviderGpsNow ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Crosshair className="w-3.5 h-3.5" />
                          )}
                          <span>تحديث موقعي الآن</span>
                        </button>
                      </div>

                      {/* Navigation + Customer Contact + One-Tap Stage Buttons */}
                      <div className="flex flex-wrap items-center gap-2.5">
                        <a
                          href={`https://www.google.com/maps/dir/?api=1&destination=${job.locationLat},${job.locationLng}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold"
                        >
                          <Navigation className="w-3.5 h-3.5" />
                          <span>فتح الاتجاهات على الخريطة</span>
                        </a>
                        <a
                          href={`tel:${job.customerPhone}`}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#13202C] hover:bg-slate-800 text-white text-xs font-extrabold"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>اتصال بالعميل</span>
                        </a>
                        <a
                          href={`https://wa.me/${normalizeEgyptPhoneForWhatsApp(job.customerPhone)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>واتساب</span>
                        </a>

                        <div className="ms-auto flex flex-wrap gap-2">
                          {job.status === 'dispatched' && (
                            <button
                              type="button"
                              disabled={actionBusyId === job.id}
                              onClick={() => void handleProviderAdvanceStage(job, 'arrived')}
                              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                            >
                              <MapPin className="w-4 h-4" />
                              <span>وصلت لموقع السيارة</span>
                            </button>
                          )}
                          {job.status === 'arrived' && (
                            <button
                              type="button"
                              disabled={actionBusyId === job.id}
                              onClick={() => void handleProviderAdvanceStage(job, 'working')}
                              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                            >
                              <Wrench className="w-4 h-4" />
                              <span>بدء الإنقاذ / السحب</span>
                            </button>
                          )}
                          {job.status === 'working' && (
                            <button
                              type="button"
                              disabled={actionBusyId === job.id}
                              onClick={() => void handleProviderAdvanceStage(job, 'completed')}
                              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                              <span>تم الإنقاذ بنجاح</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Provider Live Location Map */}
              <div className="space-y-2">
                <div className="text-xs font-extrabold text-[#13202C]">
                  موقع وحدتك الحالي (اضغط على الخريطة أو «تحديد موقعي GPS» لتحديث موقعك)
                </div>
                <SanadRoadsideMap
                  onlineUnits={onlineUnits}
                  selectedUnitId={null}
                  onSelectUnit={() => {}}
                  breakdownPoint={
                    activeProviderJobs[0]
                      ? {
                          lat: activeProviderJobs[0].locationLat,
                          lng: activeProviderJobs[0].locationLng,
                        }
                      : providerPoint
                  }
                  activeProviderPoint={activeProviderJobs[0] ? providerPoint : null}
                  activeProviderLabel="موقع وحدتك"
                  liveTrackingActive={activeProviderJobs.length > 0}
                  liveTrackingStage={
                    activeProviderJobs[0]
                      ? (activeProviderJobs[0].status as RoadsideLiveStage)
                      : null
                  }
                  pickMode="provider_pin"
                  onMapPickPoint={(pt) => {
                    setProviderPoint(pt);
                    if (myProvider.isOnline || activeProviderJobs.length > 0) {
                      void syncProviderCoordsToFirestore(myProvider, pt);
                    }
                  }}
                  focusPoint={providerFocusPoint}
                  onRequestLocateMe={() => locateViaGps('provider')}
                  locatingUser={locatingUser}
                  heightClassName="h-[300px] sm:h-[360px]"
                />
              </div>

              {/* Provider Completed Rescues History */}
              {completedProviderJobs.length > 0 && (
                <div className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-5 space-y-3">
                  <h3 className="text-sm font-extrabold text-[#13202C]">
                    سجل عمليات الإنقاذ المكتملة ({completedProviderJobs.length})
                  </h3>
                  <div className="divide-y divide-slate-100">
                    {completedProviderJobs.slice(0, 10).map((job) => (
                      <div
                        key={job.id}
                        className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <span className="font-mono-nums font-extrabold text-[#13202C]">
                            {job.requestNumber}
                          </span>{' '}
                          · {ROADSIDE_SERVICE_META[job.serviceType]?.shortLabel} · {job.corridorLabel}
                        </div>
                        <div className="font-mono-nums font-extrabold text-emerald-700">
                          {job.providerNetPriceEgp.toLocaleString('ar-EG')} ج.م
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* REGISTRATION OR REJECTED RESUBMISSION FORM */
            <form
              onSubmit={(e) => void handleRegisterProvider(e)}
              className="max-w-2xl mx-auto rounded-3xl bg-white border border-slate-200 shadow-sm p-5 sm:p-6 space-y-4"
            >
              {myProvider?.status === 'rejected' && (
                <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3.5 text-xs text-rose-900">
                  <span className="font-extrabold">سبب رفض الطلب السابق:</span>{' '}
                  {myProvider.rejectionReason || 'يرجى مراجعة البيانات وإعادة الإرسال.'}
                </div>
              )}

              <div>
                <h2 className="text-lg font-extrabold text-[#13202C]">
                  {myProvider?.status === 'rejected'
                    ? 'تعديل وإعادة تقديم طلب وحدة الإنقاذ'
                    : 'تسجيل ونش إنقاذ أو فني طوارئ طرق'}
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  يحصل صاحب الونش أو الفني على 100% من التسعيرة المتفق عليها بدون أي خصم، ويمكنك تفعيل أو إغلاق الوردية في أي وقت بضغطة زر.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <label className="text-xs font-extrabold text-[#13202C]">اسم صاحب الونش / الفني</label>
                  <input
                    type="text"
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="الاسم الثلاثي"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-[#13202C] focus:outline-none focus:border-[#C86D24] focus:bg-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-extrabold text-[#13202C]">رقم الهاتف / الواتساب</label>
                  <input
                    type="tel"
                    required
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    placeholder="01xxxxxxxxx"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-mono-nums text-[#13202C] focus:outline-none focus:border-[#C86D24] focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <label className="text-xs font-extrabold text-[#13202C]">تخصص / نوع الوحدة</label>
                  <select
                    value={regUnitType}
                    onChange={(e) => setRegUnitType(e.target.value as RoadsideProviderType)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-semibold text-[#13202C] focus:outline-none focus:border-[#C86D24] focus:bg-white"
                  >
                    {(Object.keys(ROADSIDE_PROVIDER_TYPE_META) as RoadsideProviderType[]).map((t) => (
                      <option key={t} value={t}>
                        {ROADSIDE_PROVIDER_TYPE_META[t].label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-extrabold text-[#13202C]">موديل الونش أو سيارة الخدمة</label>
                  <input
                    type="text"
                    required
                    value={regVehicleModel}
                    onChange={(e) => setRegVehicleModel(e.target.value)}
                    placeholder="مثال: ونش شيفروليه جامبو هيدروليك 2022"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-[#13202C] focus:outline-none focus:border-[#C86D24] focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <label className="text-xs font-extrabold text-[#13202C]">رقم اللوحة المعدنية</label>
                  <input
                    type="text"
                    required
                    value={regPlateNumber}
                    onChange={(e) => setRegPlateNumber(e.target.value)}
                    placeholder="مثال: ج هـ م 4821"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-[#13202C] focus:outline-none focus:border-[#C86D24] focus:bg-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-extrabold text-[#13202C]">نطاق التغطية والطرق</label>
                  <input
                    type="text"
                    required
                    value={regCoverageArea}
                    onChange={(e) => setRegCoverageArea(e.target.value)}
                    placeholder="مثال: مطروح والساحل الشمالي والضبعة"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-[#13202C] focus:outline-none focus:border-[#C86D24] focus:bg-white"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-[#13202C]">ملاحظات إضافية عن التجهيزات (اختياري)</label>
                <textarea
                  rows={2}
                  value={regNotes}
                  onChange={(e) => setRegNotes(e.target.value)}
                  placeholder="مثال: مجهز بكابل شحن قوي، كمبروسر هواء، ونش سحب 5 طن..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm text-[#13202C] focus:outline-none focus:border-[#C86D24] focus:bg-white resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={submittingProvider}
                className="w-full py-3.5 rounded-xl bg-[#13202C] hover:bg-slate-800 text-white text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {submittingProvider ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ShieldCheck className="w-4 h-4 text-amber-400" />
                )}
                <span>إرسال طلب الانضمام لمراجعة الإشراف</span>
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
