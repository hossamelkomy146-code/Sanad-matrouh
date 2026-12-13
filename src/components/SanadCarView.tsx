import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Calendar,
  Car,
  CheckCircle2,
  Clock,
  Compass,
  Copy,
  Crosshair,
  ExternalLink,
  History,
  Loader2,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Power,
  Radio,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  UserPlus,
  Waves,
  XCircle,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  CAR_DRIVER_STATUS_META,
  CAR_INTERCITY_STATUS_META,
  CAR_RIDE_STATUS_META,
  CarDriver,
  CarIntercityLiveStage,
  CarIntercityRequest,
  CarMapPin,
  CarRide,
  SANAD_BEACH_VEHICLE_META,
  UserProfile,
} from '../types';
import { formatEGP } from '../utils/pricing';
import {
  calculateSanadCarFare,
  formatCoordinatesAr,
  haversineDistanceKm,
  isInsideMatrouhGovernorate,
  LatLngPoint,
  MATROUH_CAR_PRICING,
  MATROUH_DEFAULT_CENTER,
} from '../utils/matrouhGeo';
import { RouteComputationResult, SanadCarLiveStage, SanadCarMap } from './SanadCarMap';
import { SanadCarIntercityPanel } from './SanadCarIntercityPanel';
import { SanadCarBeachesPanel } from './SanadCarBeachesPanel';
import { SanadCarTripStatusIndicator } from './SanadCarTripStatusIndicator';
import { buildWhatsAppUrl } from '../utils/whatsappMessages';
import { playAdminAlertChime } from '../utils/mobileNotifications';
import type { PaymentMethod } from '../types';
import { ServicePaymentSelector } from './ServicePaymentSelector';
import { ServicePaymentStatusBadge } from './ServicePaymentStatusBadge';
import { ProviderCollectionBadge } from './ProviderCollectionBadge';
import {
  DEFAULT_SERVICE_TRANSFER_DRAFT,
  ServiceTransferDraft,
  finalizeServicePaymentAfterBooking,
} from '../utils/servicePayments';

export type SanadCarTab = 'book' | 'beaches' | 'intercity' | 'driver';

interface SanadCarViewProps {
  userUid: string | null;
  userEmail: string | null;
  userDisplayName: string | null;
  userProfile: UserProfile | null;
  initialTab?: SanadCarTab;
  onRequestAuth: () => void;
  onBackToStore: () => void;
}

function getTimestampMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts) {
    const fn = (ts as { toMillis?: () => number }).toMillis;
    if (typeof fn === 'function') return fn();
  }
  return 0;
}

export function SanadCarView({
  userUid,
  userEmail,
  userDisplayName,
  userProfile,
  initialTab = 'book',
  onRequestAuth,
  onBackToStore,
}: SanadCarViewProps) {
  const [activeTab, setActiveTab] = useState<SanadCarTab>(initialTab);

  // Live online approved cars from PII-free carMapPins collection
  const [onlineCars, setOnlineCars] = useState<CarMapPin[]>([]);
  const [selectedCar, setSelectedCar] = useState<CarMapPin | null>(null);

  // Customer pickup & dropoff state
  const [pickup, setPickup] = useState<LatLngPoint | null>(null);
  const [pickupLabel, setPickupLabel] = useState('');
  const [dropoff, setDropoff] = useState<LatLngPoint | null>(null);
  const [dropoffLabel, setDropoffLabel] = useState('');
  const [mapPickMode, setMapPickMode] = useState<'dropoff' | 'pickup'>('dropoff');
  const [focusPoint, setFocusPoint] = useState<LatLngPoint | null>(null);
  const [locatingUser, setLocatingUser] = useState(false);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);
  const [matrouhBoundaryAlert, setMatrouhBoundaryAlert] = useState<string | null>(null);
  const [routeResult, setRouteResult] = useState<RouteComputationResult | null>(null);
  const [rideNotes, setRideNotes] = useState('');
  const [customerPhoneInput, setCustomerPhoneInput] = useState(userProfile?.phone ?? '');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [transferDraft, setTransferDraft] = useState<ServiceTransferDraft>(
    DEFAULT_SERVICE_TRANSFER_DRAFT
  );
  const [submittingRide, setSubmittingRide] = useState(false);
  const [rideError, setRideError] = useState<string | null>(null);

  // Customer's own rides
  const [customerRides, setCustomerRides] = useState<CarRide[]>([]);
  const [customerLiveAlert, setCustomerLiveAlert] = useState<string | null>(null);
  const prevCustomerRideStatusRef = useRef<Map<string, string>>(new Map());
  const customerRidesInitializedRef = useRef(false);
  const [ratingStars, setRatingStars] = useState(5);
  const [ratingNote, setRatingNote] = useState('');
  const [submittingRating, setSubmittingRating] = useState(false);
  const [cancellingRideId, setCancellingRideId] = useState<string | null>(null);

  // Driver registration & cockpit state
  const [myDriverProfile, setMyDriverProfile] = useState<CarDriver | null>(null);
  const [driverProfileLoaded, setDriverProfileLoaded] = useState(false);
  const [searchingRides, setSearchingRides] = useState<CarRide[]>([]);
  const [myDriverRides, setMyDriverRides] = useState<CarRide[]>([]);
  const [myDriverIntercityTrips, setMyDriverIntercityTrips] = useState<CarIntercityRequest[]>([]);
  const [intercityBusyId, setIntercityBusyId] = useState<string | null>(null);
  const [driverBusy, setDriverBusy] = useState(false);
  const [driverFeedback, setDriverFeedback] = useState<string | null>(null);
  const [driverError, setDriverError] = useState<string | null>(null);
  const [driverManualPin, setDriverManualPin] = useState<LatLngPoint>(MATROUH_DEFAULT_CENTER);
  const [driverApproachRoute, setDriverApproachRoute] = useState<RouteComputationResult | null>(null);
  const [syncingDriverGpsNow, setSyncingDriverGpsNow] = useState(false);
  const carMapSectionRef = useRef<HTMLDivElement | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const lastGpsSyncRef = useRef<number>(0);
  const knownSearchingIdsRef = useRef<Set<string>>(new Set());
  const driverFeedInitializedRef = useRef(false);

  // Driver onboarding form fields
  const [regName, setRegName] = useState(userProfile?.fullName || userDisplayName || '');
  const [regPhone, setRegPhone] = useState(userProfile?.phone || '');
  const [regCarModel, setRegCarModel] = useState('');
  const [regCarYear, setRegCarYear] = useState('2022');
  const [regCarColor, setRegCarColor] = useState('');
  const [regPlate, setRegPlate] = useState('');
  const [regLicense, setRegLicense] = useState('');
  const [regArea, setRegArea] = useState('مرسى مطروح');
  const [regNotes, setRegNotes] = useState('');
  const [submittingDriverApp, setSubmittingDriverApp] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (userProfile?.phone && !customerPhoneInput) {
      setCustomerPhoneInput(userProfile.phone);
    }
    if (userProfile?.fullName && !regName) {
      setRegName(userProfile.fullName);
    }
    if (userProfile?.phone && !regPhone) {
      setRegPhone(userProfile.phone);
    }
  }, [userProfile, customerPhoneInput, regName, regPhone]);

  // 0. Assigned inter-governorate trips for approved drivers
  useEffect(() => {
    if (!userUid || myDriverProfile?.status !== 'approved' || !myDriverProfile.active) {
      setMyDriverIntercityTrips([]);
      return;
    }
    const q = query(
      collection(db, 'carIntercityRequests'),
      where('assignedDriverId', '==', userUid)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: CarIntercityRequest[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CarIntercityRequest, 'id'>) }))
          .sort((a, b) => (b.travelTimestampMs || 0) - (a.travelTimestampMs || 0));
        setMyDriverIntercityTrips(list);
      },
      (err) => {
        if (err.code !== 'permission-denied') {
          handleFirestoreError(err, OperationType.LIST, 'carIntercityRequests');
        }
      }
    );
    return () => unsub();
  }, [userUid, myDriverProfile?.status, myDriverProfile?.active]);

  // 1. Real-time listener for ALL online approved cars in Matrouh (PII-free carMapPins)
  useEffect(() => {
    const q = query(collection(db, 'carMapPins'), where('isOnline', '==', true));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: CarMapPin[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<CarMapPin, 'id'>),
        }));
        setOnlineCars(list);
      },
      (err) => {
        console.warn('carMapPins listener warning:', err);
      }
    );
    return () => unsub();
  }, []);

  // 2. Auto-detect user's current GPS location when opening Sanad Car
  const locateCustomerNow = useCallback((silent = false) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setPickup(MATROUH_DEFAULT_CENTER);
      setPickupLabel('مرسى مطروح (اضغط على الخريطة لضبط موقعك بدقة)');
      if (!silent) {
        setLocationNotice('المتصفح لا يدعم تحديد الموقع التلقائي — يمكنك الضغط مباشرة على الخريطة لتحديد موقعك.');
      }
      return;
    }

    setLocatingUser(true);
    setLocationNotice(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setLocatingUser(false);
        if (isInsideMatrouhGovernorate(lat, lng)) {
          const pt = { lat, lng };
          setPickup(pt);
          setPickupLabel(`موقعي الحالي GPS (${formatCoordinatesAr(lat, lng)})`);
          setFocusPoint(pt);
          setLocationNotice(null);
        } else {
          // User is currently testing outside Matrouh Governorate: anchor nicely in Marsa Matrouh
          setPickup(MATROUH_DEFAULT_CENTER);
          setPickupLabel('مرسى مطروح — اضغط على الخريطة لتحديد نقطة الانطلاق');
          setFocusPoint(MATROUH_DEFAULT_CENTER);
          setLocationNotice(
            'موقعك الحالي خارج نطاق محافظة مطروح؛ تم ضبط الخريطة على مرسى مطروح ويمكنك تحديد نقطة الانطلاق والوجهة على الخريطة.'
          );
        }
      },
      () => {
        setLocatingUser(false);
        setPickup((prev) => prev ?? MATROUH_DEFAULT_CENTER);
        setPickupLabel((prev) =>
          prev || 'مرسى مطروح — اضغط على «تحديد موقعك» أو انقر على الخريطة'
        );
        if (!silent) {
          setLocationNotice(
            'لم نتمكن من قراءة موقعك تلقائياً (تأكد من السماح بصلاحية الموقع) — يمكنك اختيار موقعك بالنقر على الخريطة.'
          );
        }
      },
      { enableHighAccuracy: true, timeout: 9000, maximumAge: 15000 }
    );
  }, []);

  useEffect(() => {
    locateCustomerNow(true);
  }, [locateCustomerNow]);

  // 3. Real-time listener for customer's own rides (with live status transition chime & alert)
  useEffect(() => {
    if (!userUid) {
      setCustomerRides([]);
      customerRidesInitializedRef.current = false;
      prevCustomerRideStatusRef.current.clear();
      return;
    }
    const q = query(collection(db, 'carRides'), where('customerId', '==', userUid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CarRide, 'id'>) }))
          .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));

        if (customerRidesInitializedRef.current) {
          for (const ride of list) {
            const prevStatus = prevCustomerRideStatusRef.current.get(ride.id);
            if (prevStatus && prevStatus !== ride.status) {
              if (ride.status === 'accepted') {
                playAdminAlertChime();
                setCustomerLiveAlert(`تحديث مباشر: كابتن ${ride.driverName || 'سند'} في الطريق إليك الآن!`);
              } else if (ride.status === 'driver_arrived') {
                playAdminAlertChime();
                setCustomerLiveAlert(`تحديث مباشر: وصل كابتن ${ride.driverName || 'سند'} إلى موقع الالتقاء.`);
              } else if (ride.status === 'in_progress') {
                playAdminAlertChime();
                setCustomerLiveAlert('تحديث مباشر: بدأت الرحلة الآن — نتمنى لك رحلة سعيدة وآمنة.');
              } else if (ride.status === 'completed') {
                playAdminAlertChime();
                setCustomerLiveAlert('تحديث مباشر: تم الوصول وإنهاء الرحلة بنجاح — الحمد لله على السلامة!');
              }
            }
          }
        }

        prevCustomerRideStatusRef.current.clear();
        for (const ride of list) {
          prevCustomerRideStatusRef.current.set(ride.id, ride.status);
        }
        customerRidesInitializedRef.current = true;
        setCustomerRides(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'carRides');
      }
    );
    return () => unsub();
  }, [userUid]);

  // 4. Real-time listener for current user's CarDriver profile
  useEffect(() => {
    if (!userUid) {
      setMyDriverProfile(null);
      setDriverProfileLoaded(true);
      return;
    }
    const unsub = onSnapshot(
      doc(db, 'carDrivers', userUid),
      (snap) => {
        if (snap.exists()) {
          const data = { id: snap.id, ...(snap.data() as Omit<CarDriver, 'id'>) };
          setMyDriverProfile(data);
          if (isInsideMatrouhGovernorate(data.lat, data.lng)) {
            setDriverManualPin({ lat: data.lat, lng: data.lng });
          }
          if (data.status === 'rejected') {
            setRegName(data.driverName);
            setRegPhone(data.driverPhone);
            setRegCarModel(data.carBrandModel);
            setRegCarYear(data.carYear);
            setRegCarColor(data.carColor);
            setRegPlate(data.plateNumber);
            setRegLicense(data.licenseNumber);
            setRegArea(data.areaLabel);
            setRegNotes(data.notes);
          }
        } else {
          setMyDriverProfile(null);
        }
        setDriverProfileLoaded(true);
      },
      () => {
        setDriverProfileLoaded(true);
      }
    );
    return () => unsub();
  }, [userUid]);

  const isApprovedDriver =
    Boolean(myDriverProfile) &&
    myDriverProfile?.status === 'approved' &&
    myDriverProfile?.active === true;

  // 5. Real-time listeners for Approved Driver: open searching rides + driver's own rides
  useEffect(() => {
    if (!userUid || !isApprovedDriver) {
      setSearchingRides([]);
      setMyDriverRides([]);
      return;
    }

    const qSearching = query(collection(db, 'carRides'), where('status', '==', 'searching'));
    const unsubSearching = onSnapshot(
      qSearching,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CarRide, 'id'>) }))
          .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));

        if (!driverFeedInitializedRef.current) {
          knownSearchingIdsRef.current = new Set(list.map((r) => r.id));
          driverFeedInitializedRef.current = true;
        } else {
          const hasNew = list.some((r) => !knownSearchingIdsRef.current.has(r.id));
          if (hasNew && myDriverProfile?.isOnline) {
            playAdminAlertChime();
          }
          knownSearchingIdsRef.current = new Set(list.map((r) => r.id));
        }
        setSearchingRides(list);
      },
      (err) => {
        console.warn('searching rides listener:', err);
      }
    );

    const qMine = query(collection(db, 'carRides'), where('driverId', '==', userUid));
    const unsubMine = onSnapshot(
      qMine,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CarRide, 'id'>) }))
          .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
        setMyDriverRides(list);
      },
      (err) => {
        console.warn('driver rides listener:', err);
      }
    );

    return () => {
      unsubSearching();
      unsubMine();
    };
  }, [userUid, isApprovedDriver, myDriverProfile?.isOnline]);

  // Active rides derived states
  const activeCustomerRide = useMemo(
    () =>
      customerRides.find((r) =>
        ['searching', 'accepted', 'driver_arrived', 'in_progress'].includes(r.status)
      ) ?? null,
    [customerRides]
  );

  const unratedCompletedRide = useMemo(
    () =>
      customerRides.find((r) => r.status === 'completed' && (!r.customerRating || r.customerRating === 0)) ??
      null,
    [customerRides]
  );

  const activeDriverRide = useMemo(
    () =>
      myDriverRides.find((r) =>
        ['accepted', 'driver_arrived', 'in_progress'].includes(r.status)
      ) ?? null,
    [myDriverRides]
  );

  // Confirmed customer ride live tracking resolution (with fallback to online car pin)
  const isCustomerLiveTrackingActive = Boolean(
    activeCustomerRide &&
      (activeCustomerRide.status === 'accepted' ||
        activeCustomerRide.status === 'driver_arrived' ||
        activeCustomerRide.status === 'in_progress')
  );

  const customerLiveStage: SanadCarLiveStage | null = isCustomerLiveTrackingActive
    ? (activeCustomerRide!.status as SanadCarLiveStage)
    : null;

  const matchedCustomerOnlineCar = useMemo(() => {
    if (!activeCustomerRide?.driverId) return null;
    return onlineCars.find((c) => c.driverUid === activeCustomerRide.driverId) ?? null;
  }, [activeCustomerRide?.driverId, onlineCars]);

  const customerLiveDriverLocation = useMemo<LatLngPoint | null>(() => {
    if (!isCustomerLiveTrackingActive || !activeCustomerRide) return null;
    if (
      activeCustomerRide.driverLat &&
      activeCustomerRide.driverLng &&
      isInsideMatrouhGovernorate(activeCustomerRide.driverLat, activeCustomerRide.driverLng)
    ) {
      return { lat: activeCustomerRide.driverLat, lng: activeCustomerRide.driverLng };
    }
    if (
      matchedCustomerOnlineCar &&
      isInsideMatrouhGovernorate(matchedCustomerOnlineCar.lat, matchedCustomerOnlineCar.lng)
    ) {
      return { lat: matchedCustomerOnlineCar.lat, lng: matchedCustomerOnlineCar.lng };
    }
    return null;
  }, [isCustomerLiveTrackingActive, activeCustomerRide, matchedCustomerOnlineCar]);

  const customerDriverUpdatedAtMs = useMemo(() => {
    const rideTs = getTimestampMillis(activeCustomerRide?.updatedAt);
    const pinTs = getTimestampMillis(matchedCustomerOnlineCar?.updatedAt);
    return Math.max(rideTs, pinTs) || null;
  }, [activeCustomerRide?.updatedAt, matchedCustomerOnlineCar?.updatedAt]);

  const handleJumpToLiveDriverOnMap = useCallback(() => {
    if (customerLiveDriverLocation) {
      setFocusPoint({ ...customerLiveDriverLocation });
    }
    carMapSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [customerLiveDriverLocation]);

  const [copiedSafetyId, setCopiedSafetyId] = useState<string | null>(null);

  const activeDriverIntercityTrip = useMemo(
    () =>
      myDriverIntercityTrips.find(
        (t) =>
          t.status === 'confirmed' &&
          t.liveTripStage &&
          ['on_the_way', 'driver_arrived', 'in_progress'].includes(t.liveTripStage)
      ) ?? null,
    [myDriverIntercityTrips]
  );

  // Live GPS watchPosition when approved driver has shift ON or has an active local/intercity ride
  const syncDriverCoords = useCallback(
    async (lat: number, lng: number, force = false) => {
      if (!userUid || !myDriverProfile) return;
      if (!myDriverProfile.isOnline && !activeDriverRide && !activeDriverIntercityTrip) return;
      const inMatrouh = isInsideMatrouhGovernorate(lat, lng);
      const inEgypt = lat >= 22.0 && lat <= 32.0 && lng >= 24.5 && lng <= 37.0;
      if (!inMatrouh && !(activeDriverIntercityTrip && inEgypt)) return;
      const now = Date.now();
      if (!force && now - lastGpsSyncRef.current < 10000) return;
      lastGpsSyncRef.current = now;

      try {
        if (inMatrouh) {
          await updateDoc(doc(db, 'carDrivers', userUid), {
            lat,
            lng,
            lastLocationAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          if (myDriverProfile.isOnline) {
            const ratingAvg =
              myDriverProfile.ratingCount > 0
                ? Math.round((myDriverProfile.ratingSum / myDriverProfile.ratingCount) * 10) / 10
                : 0;
            await setDoc(
              doc(db, 'carMapPins', userUid),
              {
                driverUid: userUid,
                driverName: myDriverProfile.driverName,
                carBrandModel: myDriverProfile.carBrandModel,
                carYear: myDriverProfile.carYear,
                carColor: myDriverProfile.carColor,
                plateNumber: myDriverProfile.plateNumber,
                areaLabel: myDriverProfile.areaLabel || 'مرسى مطروح',
                isOnline: true,
                lat,
                lng,
                ratingAvg,
                ratingCount: myDriverProfile.ratingCount || 0,
                tripsCount: myDriverProfile.tripsCount || 0,
                updatedAt: serverTimestamp(),
              },
              { merge: true }
            );
          }
          if (activeDriverRide) {
            await updateDoc(doc(db, 'carRides', activeDriverRide.id), {
              driverLat: lat,
              driverLng: lng,
              updatedAt: serverTimestamp(),
            });
          }
        }
        if (activeDriverIntercityTrip && inEgypt) {
          await updateDoc(doc(db, 'carIntercityRequests', activeDriverIntercityTrip.id), {
            driverLat: lat,
            driverLng: lng,
            driverLastLocationAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch {
        // Non-blocking GPS heartbeat failure
      }
    },
    [userUid, myDriverProfile, activeDriverRide, activeDriverIntercityTrip]
  );

  const handleForceSyncDriverGpsNow = useCallback(() => {
    if (!userUid || !myDriverProfile) return;
    setSyncingDriverGpsNow(true);
    const finishWithPoint = (pt: LatLngPoint) => {
      setDriverManualPin(pt);
      void syncDriverCoords(pt.lat, pt.lng, true).finally(() => {
        setSyncingDriverGpsNow(false);
        setDriverFeedback('تم تحديث موقعك المباشر على خريطة العميل بنجاح.');
      });
    };

    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const { latitude, longitude } = pos.coords;
          const inEgypt = latitude >= 22.0 && latitude <= 32.0 && longitude >= 24.5 && longitude <= 37.0;
          if (isInsideMatrouhGovernorate(latitude, longitude) || (activeDriverIntercityTrip && inEgypt)) {
            finishWithPoint({ lat: latitude, lng: longitude });
          } else {
            finishWithPoint(driverManualPin);
          }
        },
        () => finishWithPoint(driverManualPin),
        { enableHighAccuracy: true, timeout: 7000, maximumAge: 5000 }
      );
    } else {
      finishWithPoint(driverManualPin);
    }
  }, [userUid, myDriverProfile, driverManualPin, syncDriverCoords, activeDriverIntercityTrip]);

  const shouldTrackDriverGps = Boolean(
    isApprovedDriver && (myDriverProfile?.isOnline || activeDriverRide || activeDriverIntercityTrip)
  );

  useEffect(() => {
    if (!shouldTrackDriverGps) {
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
        const inMatrouh = isInsideMatrouhGovernorate(latitude, longitude);
        const inEgypt = latitude >= 22.0 && latitude <= 32.0 && longitude >= 24.5 && longitude <= 37.0;
        if (inMatrouh || (activeDriverIntercityTrip && inEgypt)) {
          if (inMatrouh) setDriverManualPin({ lat: latitude, lng: longitude });
          void syncDriverCoords(latitude, longitude);
        }
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 8000, timeout: 15000 }
    );

    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [shouldTrackDriverGps, syncDriverCoords, activeDriverIntercityTrip]);

  // Automatic Matrouh fare calculation
  const fareBreakdown = useMemo(() => {
    if (!routeResult) return null;
    return calculateSanadCarFare(routeResult.distanceKm);
  }, [routeResult]);

  // Sorted online cars by distance from pickup
  const sortedOnlineCars = useMemo(() => {
    const anchor = pickup ?? MATROUH_DEFAULT_CENTER;
    return [...onlineCars].sort(
      (a, b) =>
        haversineDistanceKm(anchor, { lat: a.lat, lng: a.lng }) -
        haversineDistanceKm(anchor, { lat: b.lat, lng: b.lng })
    );
  }, [onlineCars, pickup]);

  const handleOutOfMatrouh = useCallback(() => {
    setMatrouhBoundaryAlert(
      'خدمة سند كار متاحة حالياً داخل نطاق محافظة مطروح فقط. يرجى اختيار موقع داخل محافظة مطروح.'
    );
    window.setTimeout(() => setMatrouhBoundaryAlert(null), 6000);
  }, []);

  const handleCustomerMapPick = useCallback(
    (point: LatLngPoint, label: string) => {
      setMatrouhBoundaryAlert(null);
      if (mapPickMode === 'pickup') {
        setPickup(point);
        setPickupLabel(label);
        setMapPickMode('dropoff');
      } else {
        setDropoff(point);
        setDropoffLabel(label);
      }
      setFocusPoint(point);
    },
    [mapPickMode]
  );

  const handlePlaceFromSearch = useCallback(
    (point: LatLngPoint, label: string) => {
      setMatrouhBoundaryAlert(null);
      if (mapPickMode === 'pickup') {
        setPickup(point);
        setPickupLabel(label);
        setMapPickMode('dropoff');
      } else {
        setDropoff(point);
        setDropoffLabel(label);
      }
      setFocusPoint(point);
    },
    [mapPickMode]
  );

  // Submit Customer Ride Request
  async function handleRequestRide(e: React.FormEvent) {
    e.preventDefault();
    setRideError(null);

    if (!userUid) {
      onRequestAuth();
      return;
    }
    if (!pickup || !isInsideMatrouhGovernorate(pickup.lat, pickup.lng)) {
      setRideError('يرجى تحديد موقع الانطلاق داخل محافظة مطروح.');
      return;
    }
    if (!dropoff || !isInsideMatrouhGovernorate(dropoff.lat, dropoff.lng)) {
      setRideError('يرجى اختيار الوجهة التي تريد الذهاب إليها داخل محافظة مطروح.');
      return;
    }
    const cleanPhone = customerPhoneInput.trim();
    if (cleanPhone.length < 8) {
      setRideError('يرجى كتابة رقم تليفون صحيح لكي يتواصل معك الكابتن.');
      return;
    }

    const distanceKm =
      routeResult?.distanceKm ??
      Math.max(0.2, Math.round(haversineDistanceKm(pickup, dropoff) * 1.25 * 100) / 100);
    const durationMin =
      routeResult?.durationMin ?? Math.max(3, Math.round((distanceKm / 30) * 60));
    const fare = calculateSanadCarFare(distanceKm);
    const rideNumber = `CAR-${Math.floor(100000 + Math.random() * 900000)}`;

    setSubmittingRide(true);
    try {
      const createdRef = await addDoc(collection(db, 'carRides'), {
        rideNumber,
        customerId: userUid,
        customerName: (userProfile?.fullName || userDisplayName || 'عميل سند').slice(0, 120),
        customerPhone: cleanPhone.slice(0, 25),
        paymentMethod,
        pickupLat: pickup.lat,
        pickupLng: pickup.lng,
        pickupLabel: (pickupLabel || formatCoordinatesAr(pickup.lat, pickup.lng)).slice(0, 300),
        dropoffLat: dropoff.lat,
        dropoffLng: dropoff.lng,
        dropoffLabel: (dropoffLabel || formatCoordinatesAr(dropoff.lat, dropoff.lng)).slice(0, 300),
        distanceKm: fare.distanceKm,
        durationMin,
        baseFareEgp: fare.baseFareEgp,
        extraKm: fare.extraKm,
        extraFareEgp: fare.extraFareEgp,
        totalFareEgp: fare.totalFareEgp,
        notes: rideNotes.trim().slice(0, 400),
        preferredDriverId: selectedCar?.driverUid || '',
        status: 'searching',
        driverId: '',
        driverName: '',
        driverPhone: '',
        carBrandModel: '',
        carColor: '',
        plateNumber: '',
        driverLat: 0,
        driverLng: 0,
        cancellationReason: '',
        cancelledByRole: '',
        customerRating: 0,
        customerRatingNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await finalizeServicePaymentAfterBooking({
        serviceType: 'car_ride',
        requestId: createdRef.id,
        requestNumber: rideNumber,
        customerId: userUid,
        customerName: (userProfile?.fullName || userDisplayName || 'عميل سند').slice(0, 120),
        customerPhone: cleanPhone.slice(0, 25),
        customerEmail: userProfile?.email || '',
        customerAddress: (pickupLabel || 'مرسى مطروح').slice(0, 240),
        paymentMethod,
        amountEgp: fare.totalFareEgp,
        transferDraft,
      }).catch(() => {});
      setRideNotes('');
      setTransferDraft(DEFAULT_SERVICE_TRANSFER_DRAFT);
      setSelectedCar(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'carRides');
      setRideError('تعذر إرسال طلب السيارة. تأكد من الاتصال بالإنترنت وحاول مرة أخرى.');
    } finally {
      setSubmittingRide(false);
    }
  }

  async function handleCustomerCancelRide(ride: CarRide) {
    setCancellingRideId(ride.id);
    try {
      await updateDoc(doc(db, 'carRides', ride.id), {
        status: 'cancelled',
        cancelledByRole: 'customer',
        cancellationReason: 'تم الإلغاء بواسطة العميل',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `carRides/${ride.id}`);
    } finally {
      setCancellingRideId(null);
    }
  }

  async function handleSubmitRideRating(ride: CarRide) {
    setSubmittingRating(true);
    try {
      await updateDoc(doc(db, 'carRides', ride.id), {
        customerRating: ratingStars,
        customerRatingNote: ratingNote.trim().slice(0, 300),
        updatedAt: serverTimestamp(),
      });
      setRatingStars(5);
      setRatingNote('');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `carRides/${ride.id}`);
    } finally {
      setSubmittingRating(false);
    }
  }

  // Submit / Resubmit Car Owner Application («انضم كصاحب سيارة»)
  async function handleSubmitDriverApplication(e: React.FormEvent) {
    e.preventDefault();
    setDriverError(null);
    setDriverFeedback(null);

    if (!userUid) {
      onRequestAuth();
      return;
    }
    if (regName.trim().length < 2) {
      setDriverError('يرجى إدخال اسمك الكامل.');
      return;
    }
    if (regPhone.trim().length < 8) {
      setDriverError('يرجى إدخال رقم موبايل صحيح للتواصل.');
      return;
    }
    if (regCarModel.trim().length < 2) {
      setDriverError('يرجى إدخال نوع وموديل السيارة (مثال: نيسان صني أو هيونداي النترا).');
      return;
    }
    if (regCarColor.trim().length < 2 || regPlate.trim().length < 2) {
      setDriverError('يرجى إدخال لون السيارة ورقم اللوحة.');
      return;
    }

    setSubmittingDriverApp(true);
    try {
      const isResubmit = myDriverProfile?.status === 'rejected';
      if (isResubmit) {
        await updateDoc(doc(db, 'carDrivers', userUid), {
          driverName: regName.trim().slice(0, 120),
          driverPhone: regPhone.trim().slice(0, 25),
          carBrandModel: regCarModel.trim().slice(0, 120),
          carYear: (regCarYear.trim() || '2022').slice(0, 10),
          carColor: regCarColor.trim().slice(0, 40),
          plateNumber: regPlate.trim().slice(0, 32),
          licenseNumber: regLicense.trim().slice(0, 40),
          areaLabel: (regArea.trim() || 'مرسى مطروح').slice(0, 120),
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
        await setDoc(doc(db, 'carDrivers', userUid), {
          ownerUid: userUid,
          email: (userEmail || userProfile?.email || '').slice(0, 160),
          driverName: regName.trim().slice(0, 120),
          driverPhone: regPhone.trim().slice(0, 25),
          carBrandModel: regCarModel.trim().slice(0, 120),
          carYear: (regCarYear.trim() || '2022').slice(0, 10),
          carColor: regCarColor.trim().slice(0, 40),
          plateNumber: regPlate.trim().slice(0, 32),
          licenseNumber: regLicense.trim().slice(0, 40),
          areaLabel: (regArea.trim() || 'مرسى مطروح').slice(0, 120),
          notes: regNotes.trim().slice(0, 400),
          status: 'pending',
          active: false,
          isOnline: false,
          lat: MATROUH_DEFAULT_CENTER.lat,
          lng: MATROUH_DEFAULT_CENTER.lng,
          rejectionReason: '',
          approvedByUid: '',
          approvedByName: '',
          ratingSum: 0,
          ratingCount: 0,
          tripsCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setDriverFeedback(
        'تم إرسال طلب تسجيل سيارتك بنجاح! سيصل إشعار فوري للمشرفين للمراجعة والاعتماد، وبمجرد الموافقة ستتمكن من تفعيل الوردية والظهور على الخريطة.'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `carDrivers/${userUid}`);
      setDriverError('حدث خطأ أثناء حفظ البيانات. يرجى المحاولة مرة أخرى.');
    } finally {
      setSubmittingDriverApp(false);
    }
  }

  // Toggle Driver Shift ON / OFF («تفعيل الوردية» / «إغلاق الوردية»)
  async function handleToggleDriverShift(turnOnline: boolean) {
    if (!userUid || !myDriverProfile || !isApprovedDriver) return;
    setDriverBusy(true);
    setDriverError(null);
    setDriverFeedback(null);

    const resolveDriverCoords = (): Promise<LatLngPoint> => {
      return new Promise((resolve) => {
        const fallback = isInsideMatrouhGovernorate(driverManualPin.lat, driverManualPin.lng)
          ? driverManualPin
          : MATROUH_DEFAULT_CENTER;

        if (!turnOnline || typeof navigator === 'undefined' || !navigator.geolocation) {
          resolve(fallback);
          return;
        }
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const { latitude, longitude } = pos.coords;
            if (isInsideMatrouhGovernorate(latitude, longitude)) {
              const pt = { lat: latitude, lng: longitude };
              setDriverManualPin(pt);
              resolve(pt);
            } else {
              resolve(fallback);
            }
          },
          () => resolve(fallback),
          { enableHighAccuracy: true, timeout: 7000, maximumAge: 10000 }
        );
      });
    };

    try {
      const coords = await resolveDriverCoords();
      const ratingAvg =
        myDriverProfile.ratingCount > 0
          ? Math.round((myDriverProfile.ratingSum / myDriverProfile.ratingCount) * 10) / 10
          : 0;

      await updateDoc(doc(db, 'carDrivers', userUid), {
        isOnline: turnOnline,
        lat: coords.lat,
        lng: coords.lng,
        lastLocationAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await setDoc(
        doc(db, 'carMapPins', userUid),
        {
          driverUid: userUid,
          driverName: myDriverProfile.driverName,
          carBrandModel: myDriverProfile.carBrandModel,
          carYear: myDriverProfile.carYear,
          carColor: myDriverProfile.carColor,
          plateNumber: myDriverProfile.plateNumber,
          areaLabel: myDriverProfile.areaLabel || 'مرسى مطروح',
          isOnline: turnOnline,
          lat: coords.lat,
          lng: coords.lng,
          ratingAvg,
          ratingCount: myDriverProfile.ratingCount || 0,
          tripsCount: myDriverProfile.tripsCount || 0,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      setDriverFeedback(
        turnOnline
          ? 'تم تفعيل الوردية بنجاح! سيارتك ظاهرة الآن للعملاء على خريطة مطروح وجاهزة لاستقبال المشاوير.'
          : 'تم إغلاق الوردية بنجاح وإخفاء سيارتك من الخريطة. يمكنك التفعيل مجدداً في أي وقت.'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `carDrivers/${userUid}`);
      setDriverError('تعذر تحديث حالة الوردية. حاول مرة أخرى.');
    } finally {
      setDriverBusy(false);
    }
  }

  async function handleDriverAcceptRide(ride: CarRide) {
    if (!userUid || !myDriverProfile || !isApprovedDriver) return;
    setDriverBusy(true);
    setDriverError(null);
    setDriverFeedback(null);
    try {
      const lat = isInsideMatrouhGovernorate(driverManualPin.lat, driverManualPin.lng)
        ? driverManualPin.lat
        : MATROUH_DEFAULT_CENTER.lat;
      const lng = isInsideMatrouhGovernorate(driverManualPin.lat, driverManualPin.lng)
        ? driverManualPin.lng
        : MATROUH_DEFAULT_CENTER.lng;

      await updateDoc(doc(db, 'carRides', ride.id), {
        status: 'accepted',
        driverId: userUid,
        driverName: myDriverProfile.driverName,
        driverPhone: myDriverProfile.driverPhone,
        carBrandModel: myDriverProfile.carBrandModel,
        carColor: myDriverProfile.carColor,
        plateNumber: myDriverProfile.plateNumber,
        driverLat: lat,
        driverLng: lng,
        acceptedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setDriverFeedback(`تم قبول المشوار #${ride.rideNumber}! توجه الآن لموقع العميل.`);
    } catch {
      setDriverError('عذراً، يبدو أن كابتن آخر سبق وقبل هذا المشوار أو تم إلغاؤه.');
    } finally {
      setDriverBusy(false);
    }
  }

  async function handleDriverProgressRide(
    ride: CarRide,
    nextStatus: 'driver_arrived' | 'in_progress' | 'completed' | 'cancelled'
  ) {
    if (!userUid || !myDriverProfile) return;
    setDriverBusy(true);
    setDriverError(null);
    setDriverFeedback(null);
    try {
      const updates: Record<string, unknown> = {
        status: nextStatus,
        driverLat: driverManualPin.lat,
        driverLng: driverManualPin.lng,
        updatedAt: serverTimestamp(),
      };
      if (nextStatus === 'driver_arrived') updates.arrivedAt = serverTimestamp();
      if (nextStatus === 'in_progress') updates.startedAt = serverTimestamp();
      if (nextStatus === 'completed') updates.completedAt = serverTimestamp();
      if (nextStatus === 'cancelled') {
        updates.cancelledByRole = 'driver';
        updates.cancellationReason = 'تم الاعتذار عن المشوار بواسطة الكابتن';
      }

      await updateDoc(doc(db, 'carRides', ride.id), updates);

      if (nextStatus === 'completed') {
        const nextTripsCount = (myDriverProfile.tripsCount || 0) + 1;
        await updateDoc(doc(db, 'carDrivers', userUid), {
          tripsCount: nextTripsCount,
          updatedAt: serverTimestamp(),
        });
        await setDoc(
          doc(db, 'carMapPins', userUid),
          {
            driverUid: userUid,
            driverName: myDriverProfile.driverName,
            carBrandModel: myDriverProfile.carBrandModel,
            carYear: myDriverProfile.carYear,
            carColor: myDriverProfile.carColor,
            plateNumber: myDriverProfile.plateNumber,
            areaLabel: myDriverProfile.areaLabel || 'مرسى مطروح',
            isOnline: myDriverProfile.isOnline,
            lat: driverManualPin.lat,
            lng: driverManualPin.lng,
            ratingAvg:
              myDriverProfile.ratingCount > 0
                ? Math.round((myDriverProfile.ratingSum / myDriverProfile.ratingCount) * 10) / 10
                : 0,
            ratingCount: myDriverProfile.ratingCount || 0,
            tripsCount: nextTripsCount,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
        setDriverFeedback(`تم إنهاء المشوار #${ride.rideNumber} بنجاح! الأجرة المحصّلة: ${formatEGP(ride.totalFareEgp)}.`);
      } else if (nextStatus === 'driver_arrived') {
        setDriverFeedback(`تم إرسال تحديث «وصلت لموقع العميل» للعميل ${ride.customerName}.`);
      } else if (nextStatus === 'in_progress') {
        setDriverFeedback(`بدأت الرحلة #${ride.rideNumber} الآن — يظهر التحديث المباشر للعميل.`);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `carRides/${ride.id}`);
      setDriverError('تعذر تحديث حالة المشوار.');
    } finally {
      setDriverBusy(false);
    }
  }

  async function handleDriverProgressIntercityTrip(
    trip: CarIntercityRequest,
    nextStage: Exclude<CarIntercityLiveStage, 'scheduled'>
  ) {
    if (!userUid || !isApprovedDriver) return;
    setIntercityBusyId(trip.id);
    setDriverError(null);
    setDriverFeedback(null);
    try {
      const updates: Record<string, unknown> = {
        liveTripStage: nextStage,
        customerNotified: false,
        updatedAt: serverTimestamp(),
      };
      if (nextStage === 'on_the_way') updates.onTheWayAt = serverTimestamp();
      if (nextStage === 'driver_arrived') updates.arrivedPickupAt = serverTimestamp();
      if (nextStage === 'in_progress') updates.startedAt = serverTimestamp();
      if (nextStage === 'arrived') {
        updates.status = 'completed';
        updates.completedAt = serverTimestamp();
      } else if (typeof navigator !== 'undefined' && navigator.geolocation) {
        try {
          const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(resolve, reject, {
              enableHighAccuracy: true,
              timeout: 3500,
              maximumAge: 10000,
            });
          });
          const { latitude, longitude } = pos.coords;
          if (latitude >= 22.0 && latitude <= 32.0 && longitude >= 24.5 && longitude <= 37.0) {
            updates.driverLat = latitude;
            updates.driverLng = longitude;
            updates.driverLastLocationAt = serverTimestamp();
          }
        } catch {
          // Non-blocking initial GPS capture
        }
      }
      await updateDoc(doc(db, 'carIntercityRequests', trip.id), updates);
      const stageFeedback: Record<Exclude<CarIntercityLiveStage, 'scheduled'>, string> = {
        on_the_way: `تم إرسال تحديث «في الطريق للعميل» لرحلة #${trip.requestNumber}.`,
        driver_arrived: `تم إرسال تحديث «وصلت لموقع الالتقاء» للعميل في رحلة #${trip.requestNumber}.`,
        in_progress: `بدأت رحلة المحافظة #${trip.requestNumber} الآن — التحديث ظاهر للعميل مباشرة.`,
        arrived: `تم تسجيل الوصول وإنهاء رحلة المحافظة #${trip.requestNumber} بنجاح!`,
      };
      setDriverFeedback(stageFeedback[nextStage]);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `carIntercityRequests/${trip.id}`);
      setDriverError('تعذر تحديث حالة رحلة المحافظات.');
    } finally {
      setIntercityBusyId(null);
    }
  }

  const completedDriverStats = useMemo(() => {
    const completed = myDriverRides.filter((r) => r.status === 'completed');
    const totalEarned = completed.reduce((sum, r) => sum + (r.totalFareEgp || 0), 0);
    return { count: completed.length, totalEarned };
  }, [myDriverRides]);

  const prioritizedSearchingRides = useMemo(() => {
    return [...searchingRides].sort((a, b) => {
      const aMine = a.preferredDriverId === userUid ? 1 : 0;
      const bMine = b.preferredDriverId === userUid ? 1 : 0;
      return bMine - aMine;
    });
  }, [searchingRides, userUid]);

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-6 py-5 sm:py-7 space-y-5">
      {/* Top Hero Header */}
      <div className="rounded-2xl bg-gradient-to-l from-[#13202C] via-[#1B2F42] to-[#13202C] text-white p-5 sm:p-6 shadow-md relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 relative z-10">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onBackToStore}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold transition-colors cursor-pointer"
              >
                <ArrowRight className="w-3.5 h-3.5" />
                <span>العودة للمتجر</span>
              </button>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/30 text-amber-200 text-xs font-extrabold">
                <MapPin className="w-3.5 h-3.5" />
                <span>محافظة مطروح</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-xs font-extrabold">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span className="font-mono-nums">{onlineCars.length}</span>
                <span>سيارة متاحة الآن</span>
              </span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-extrabold flex items-center gap-2.5">
              <Car className="w-7 h-7 text-[#F59E0B] shrink-0" />
              <span>سند كار — مشاوير مطروح وتوصيل المحافظات</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-200 max-w-2xl leading-relaxed">
              اطلب سيارة فوراً داخل مطروح ({MATROUH_CAR_PRICING.baseCordonFareEgp} ج.م داخل كردون{' '}
              {MATROUH_CAR_PRICING.cordonRadiusKm} كم + {MATROUH_CAR_PRICING.extraPerKmEgp} ج.م لكل
              كم إضافي) أو احجز{' '}
              <strong className="text-cyan-300">سند شواطئ</strong> (ملاكي · سوزوكي · ميكروباص ذهاب
              وعودة) أو{' '}
              <strong className="text-sky-300">توصيل للمحافظات</strong> بتسعيرة فورية وإلغاء مجاني
              قبل 24 ساعة.
            </p>
          </div>

          {/* Primary Role / Mode Switcher */}
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('book')}
              className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
                activeTab === 'book'
                  ? 'bg-[#C86D24] text-white shadow-lg'
                  : 'bg-white/10 text-white hover:bg-white/20 border border-white/15'
              }`}
            >
              <Navigation className="w-4 h-4" />
              <span>داخل مطروح</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('beaches')}
              className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
                activeTab === 'beaches'
                  ? 'bg-cyan-600 text-white shadow-lg'
                  : 'bg-white/10 text-white hover:bg-white/20 border border-white/15'
              }`}
            >
              <Waves className="w-4 h-4" />
              <span>سند شواطئ</span>
              <span className="px-1.5 py-0.5 rounded bg-white/20 text-[10px] font-extrabold">
                ذهاب وعودة
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('intercity')}
              className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
                activeTab === 'intercity'
                  ? 'bg-sky-600 text-white shadow-lg'
                  : 'bg-white/10 text-white hover:bg-white/20 border border-white/15'
              }`}
            >
              <Compass className="w-4 h-4" />
              <span>توصيل للمحافظات</span>
              <span className="px-1.5 py-0.5 rounded bg-white/20 text-[10px] font-extrabold">
                ملاكي
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('driver')}
              className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
                activeTab === 'driver'
                  ? 'bg-emerald-600 text-white shadow-lg'
                  : 'bg-white/10 text-white hover:bg-white/20 border border-white/15'
              }`}
            >
              <UserPlus className="w-4 h-4" />
              <span>
                {isApprovedDriver ? 'لوحة الكابتن والوردية' : 'انضم كصاحب سيارة'}
              </span>
              {isApprovedDriver && myDriverProfile?.isOnline && (
                <span className="w-2 h-2 rounded-full bg-emerald-300 animate-pulse" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Out-of-Matrouh Boundary Alert */}
      {matrouhBoundaryAlert && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs sm:text-sm font-bold flex items-center gap-2.5">
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
          <span>{matrouhBoundaryAlert}</span>
        </div>
      )}

      {/* ============================================================
          TAB 1: CUSTOMER RIDE BOOKING & LIVE MAP
          ============================================================ */}
      {activeTab === 'book' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Map Column */}
          <div ref={carMapSectionRef} className="lg:col-span-7 space-y-3">
            {locationNotice && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <span>{locationNotice}</span>
              </div>
            )}

            <SanadCarMap
              onlineCars={onlineCars}
              selectedCarId={selectedCar?.driverUid ?? null}
              onSelectCar={setSelectedCar}
              pickup={
                activeCustomerRide
                  ? { lat: activeCustomerRide.pickupLat, lng: activeCustomerRide.pickupLng }
                  : pickup
              }
              dropoff={
                activeCustomerRide
                  ? { lat: activeCustomerRide.dropoffLat, lng: activeCustomerRide.dropoffLng }
                  : dropoff
              }
              activeDriverLocation={customerLiveDriverLocation}
              activeDriverLabel={
                activeCustomerRide?.driverName
                  ? `كابتن ${activeCustomerRide.driverName}`
                  : 'الكابتن'
              }
              activeDriverVehicle={
                activeCustomerRide
                  ? `${activeCustomerRide.carBrandModel} • ${activeCustomerRide.carColor} (${activeCustomerRide.plateNumber})`
                  : ''
              }
              activeDriverUpdatedAtMs={customerDriverUpdatedAtMs}
              liveTrackingActive={isCustomerLiveTrackingActive}
              liveTrackingStage={customerLiveStage}
              onDriverApproachRouteComputed={setDriverApproachRoute}
              mapPickMode={mapPickMode}
              onMapPickPoint={handleCustomerMapPick}
              onOutOfMatrouhAttempt={handleOutOfMatrouh}
              onRouteComputed={setRouteResult}
              focusPoint={focusPoint}
              onRequestLocateMe={() => locateCustomerNow(false)}
              locatingUser={locatingUser}
              showPlacesSearch={!activeCustomerRide}
              searchPlaceholder={
                mapPickMode === 'pickup'
                  ? 'ابحث عن نقطة الانطلاق داخل مطروح...'
                  : 'إلى أين تريد الذهاب داخل مطروح؟ ابحث أو اضغط على الخريطة...'
              }
              onPlacePickedFromSearch={handlePlaceFromSearch}
            />

            {/* Nearby Online Cars Quick Strip */}
            {!activeCustomerRide && (
              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-extrabold text-[#13202C] flex items-center gap-2">
                    <Car className="w-4 h-4 text-[#C86D24]" />
                    <span>السيارات المتاحة الآن في مطروح ({sortedOnlineCars.length})</span>
                  </h2>
                  {selectedCar && (
                    <button
                      type="button"
                      onClick={() => setSelectedCar(null)}
                      className="text-xs font-bold text-[#C86D24] hover:underline cursor-pointer"
                    >
                      إرسال لأي سيارة متاحة
                    </button>
                  )}
                </div>

                {sortedOnlineCars.length === 0 ? (
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-center space-y-2">
                    <p className="text-xs sm:text-sm font-bold text-slate-700">
                      لا توجد سيارات مفعّلة على الخريطة في هذه اللحظة
                    </p>
                    <p className="text-xs text-slate-500">
                      يمكنك مع ذلك إرسال طلب المشوار الآن وسيتلقى الكباتن المعتمدون تنبيهاً فورياً، أو انضم كصاحب سيارة وابدأ العمل!
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('driver')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#13202C] text-white text-xs font-bold cursor-pointer"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>انضم كصاحب سيارة</span>
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {sortedOnlineCars.slice(0, 6).map((car) => {
                      const isPicked = selectedCar?.driverUid === car.driverUid;
                      const distKm = pickup
                        ? haversineDistanceKm(pickup, { lat: car.lat, lng: car.lng })
                        : null;
                      return (
                        <button
                          key={car.driverUid}
                          type="button"
                          onClick={() => {
                            setSelectedCar(isPicked ? null : car);
                            setFocusPoint({ lat: car.lat, lng: car.lng });
                          }}
                          className={`p-3 rounded-xl border text-start transition-all cursor-pointer ${
                            isPicked
                              ? 'border-[#C86D24] bg-amber-50/70 ring-2 ring-[#C86D24]/20'
                              : 'border-slate-200 hover:border-[#C86D24]/60 bg-white'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-xs font-extrabold text-[#13202C] truncate">
                                كابتن {car.driverName}
                              </div>
                              <div className="text-[11px] text-slate-600 truncate">
                                {car.carBrandModel} • {car.carColor}
                              </div>
                            </div>
                            <span className="text-[10px] font-mono-nums font-extrabold px-2 py-0.5 rounded bg-slate-100 text-[#13202C] shrink-0">
                              {car.plateNumber}
                            </span>
                          </div>
                          <div className="flex items-center justify-between mt-2 text-[11px]">
                            <span className="text-emerald-700 font-bold">
                              {distKm !== null ? `يبعد ~${distKm.toFixed(1)} كم` : car.areaLabel}
                            </span>
                            <span className="inline-flex items-center gap-0.5 text-amber-700 font-bold">
                              <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                              {car.ratingCount > 0 ? car.ratingAvg.toFixed(1) : 'جديد'}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Booking Form / Active Ride Tracker Column */}
          <div className="lg:col-span-5 space-y-4">
            {/* Active Ride Live Tracker */}
            {activeCustomerRide ? (
              <div className="rounded-2xl border-2 border-[#C86D24]/40 bg-white p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs text-slate-500 font-semibold">مشوارك الحالي</div>
                    <div className="font-mono-nums text-base font-extrabold text-[#13202C]">
                      #{activeCustomerRide.rideNumber}
                    </div>
                  </div>
                  <div className="text-end font-mono-nums">
                    <div className="text-[10px] text-slate-500 font-semibold">الأجرة التلقائية</div>
                    <div className="text-base font-extrabold text-[#C86D24]">
                      {formatEGP(activeCustomerRide.totalFareEgp)}
                    </div>
                  </div>
                </div>

                <ServicePaymentStatusBadge
                  serviceType="car_ride"
                  requestId={activeCustomerRide.id}
                  requestNumber={activeCustomerRide.rideNumber}
                  paymentMethod={activeCustomerRide.paymentMethod}
                  amountEgp={activeCustomerRide.totalFareEgp}
                  customerId={activeCustomerRide.customerId}
                  customerName={activeCustomerRide.customerName}
                  customerPhone={activeCustomerRide.customerPhone}
                  customerEmail={userProfile?.email || ''}
                  customerAddress={activeCustomerRide.pickupLabel}
                />

                {customerLiveAlert && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 text-xs font-extrabold flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>{customerLiveAlert}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setCustomerLiveAlert(null)}
                      className="text-[11px] font-bold text-emerald-700 hover:underline shrink-0 cursor-pointer"
                    >
                      إخفاء
                    </button>
                  </div>
                )}

                {/* Live Trip Status Indicator (Customer View) */}
                <SanadCarTripStatusIndicator
                  mode="local"
                  viewerRole="customer"
                  ride={activeCustomerRide}
                />

                {/* Driver Card once accepted */}
                {activeCustomerRide.driverId ? (
                  <div className="rounded-xl bg-[#13202C] text-white p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-[11px] text-amber-300 font-bold">بيانات الكابتن والسيارة</div>
                        <div className="text-base font-extrabold">
                          كابتن {activeCustomerRide.driverName}
                        </div>
                        <div className="text-xs text-slate-300">
                          {activeCustomerRide.carBrandModel} • {activeCustomerRide.carColor}
                        </div>
                      </div>
                      <div className="px-3 py-1.5 rounded-lg bg-white/15 border border-white/20 font-mono-nums text-xs font-extrabold">
                        {activeCustomerRide.plateNumber}
                      </div>
                    </div>

                    {/* Live Google Maps Driver Tracking Bar */}
                    <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/35 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Radio className="w-4 h-4 text-emerald-400 animate-pulse shrink-0" />
                        <div className="min-w-0">
                          <div className="text-[11px] font-extrabold text-emerald-300">
                            تتبع الكابتن المباشر على Google Maps
                          </div>
                          <div className="text-[11px] text-slate-200 font-mono-nums">
                            {customerLiveDriverLocation ? (
                              driverApproachRoute ? (
                                <>
                                  {activeCustomerRide.status === 'in_progress'
                                    ? 'متبقي للوجهة:'
                                    : 'يبعد عنك:'}{' '}
                                  <strong>{driverApproachRoute.distanceKm.toFixed(1)} كم</strong> · ~
                                  <strong>{driverApproachRoute.durationMin} دقيقة</strong>
                                </>
                              ) : (
                                'موقع الكابتن ظاهر مباشرة على الخريطة'
                              )
                            ) : (
                              'جاري التقاط موقع الكابتن المباشر عبر GPS...'
                            )}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleJumpToLiveDriverOnMap}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#13202C] text-[11px] font-extrabold cursor-pointer shrink-0 transition-colors"
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        <span>تتبع على الخريطة</span>
                      </button>
                    </div>

                    {/* Safety & Family Share Bar */}
                    <div className="rounded-xl bg-white/10 border border-white/15 px-3 py-2.5 space-y-2">
                      <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-amber-200">
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                        <span>أمان الرحلة · شارك مسار السيارة المباشر مع أسرتك</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <a
                          href={`https://wa.me/?text=${encodeURIComponent(
                            [
                              `🛡️ أمان رحلتي على سند كار (#${activeCustomerRide.rideNumber})`,
                              `الكابتن: ${activeCustomerRide.driverName} (${activeCustomerRide.driverPhone})`,
                              `السيارة: ${activeCustomerRide.carBrandModel} · ${activeCustomerRide.carColor} · لوحة: ${activeCustomerRide.plateNumber}`,
                              `من: ${activeCustomerRide.pickupLabel}`,
                              `إلى: ${activeCustomerRide.dropoffLabel}`,
                              customerLiveDriverLocation
                                ? `الموقع المباشر للسيارة الآن: https://www.google.com/maps?q=${customerLiveDriverLocation.lat},${customerLiveDriverLocation.lng}`
                                : '',
                            ]
                              .filter(Boolean)
                              .join('\n')
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#13202C] text-[11px] font-extrabold transition-colors"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          <span>مشاركة مع العائلة</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            const txt = [
                              `رحلة سند كار #${activeCustomerRide.rideNumber}`,
                              `الكابتن: ${activeCustomerRide.driverName} (${activeCustomerRide.driverPhone})`,
                              `السيارة: ${activeCustomerRide.carBrandModel} - ${activeCustomerRide.carColor} - لوحة ${activeCustomerRide.plateNumber}`,
                              `المسار: ${activeCustomerRide.pickupLabel} -> ${activeCustomerRide.dropoffLabel}`,
                              customerLiveDriverLocation
                                ? `موقع السيارة الآن: https://www.google.com/maps?q=${customerLiveDriverLocation.lat},${customerLiveDriverLocation.lng}`
                                : '',
                            ]
                              .filter(Boolean)
                              .join('\n');
                            void navigator.clipboard?.writeText(txt).then(() => {
                              setCopiedSafetyId(activeCustomerRide.id);
                              window.setTimeout(() => setCopiedSafetyId(null), 2500);
                            });
                          }}
                          className="inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[11px] font-extrabold cursor-pointer transition-colors"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>
                            {copiedSafetyId === activeCustomerRide.id
                              ? 'تم النسخ!'
                              : 'نسخ بيانات الأمان'}
                          </span>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <a
                        href={`tel:${activeCustomerRide.driverPhone}`}
                        className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold"
                      >
                        <Phone className="w-4 h-4" />
                        <span>اتصال بالكابتن</span>
                      </a>
                      <a
                        href={buildWhatsAppUrl(
                          activeCustomerRide.driverPhone,
                          `أهلاً كابتن ${activeCustomerRide.driverName}، بخصوص مشوار سند كار رقم ${activeCustomerRide.rideNumber}`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-extrabold"
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span>واتساب</span>
                      </a>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 flex items-center gap-3">
                    <Loader2 className="w-5 h-5 text-[#C86D24] animate-spin shrink-0" />
                    <div className="text-xs text-amber-900">
                      <div className="font-extrabold">جاري إرسال طلبك للكباتن المتاحين في مطروح...</div>
                      <div>سيظهر اسم الكابتن ورقم السيارة واللوحة فوراً بمجرد القبول.</div>
                    </div>
                  </div>
                )}

                {/* Route & Fare Summary */}
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2 text-xs">
                  <div className="flex items-start gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 mt-1 shrink-0" />
                    <div>
                      <div className="text-[10px] text-slate-500">نقطة الانطلاق</div>
                      <div className="font-bold text-[#13202C]">{activeCustomerRide.pickupLabel}</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#C86D24] mt-1 shrink-0" />
                    <div>
                      <div className="text-[10px] text-slate-500">الوجهة</div>
                      <div className="font-bold text-[#13202C]">{activeCustomerRide.dropoffLabel}</div>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
                    <span className="text-slate-600 font-bold">
                      المسافة: {activeCustomerRide.distanceKm.toFixed(1)} كم (~{activeCustomerRide.durationMin} دقيقة)
                    </span>
                    <span className="font-mono-nums text-base font-extrabold text-[#C86D24]">
                      {formatEGP(activeCustomerRide.totalFareEgp)}
                    </span>
                  </div>
                </div>

                {['searching', 'accepted', 'driver_arrived'].includes(activeCustomerRide.status) && (
                  <button
                    type="button"
                    disabled={cancellingRideId === activeCustomerRide.id}
                    onClick={() => void handleCustomerCancelRide(activeCustomerRide)}
                    className="w-full py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>إلغاء المشوار</span>
                  </button>
                )}
              </div>
            ) : (
              /* Booking Card */
              <form
                onSubmit={handleRequestRide}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-extrabold text-[#13202C] flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#C86D24]" />
                    <span>تفاصيل المشوار والتسعير التلقائي</span>
                  </h2>
                </div>

                {/* Pickup & Dropoff Pickers */}
                <div className="space-y-2.5">
                  <div
                    className={`p-3 rounded-xl border transition-colors ${
                      mapPickMode === 'pickup'
                        ? 'border-emerald-500 bg-emerald-50/60'
                        : 'border-slate-200 bg-slate-50/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[11px] font-extrabold text-emerald-800 flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                        موقع الانطلاق (موقعك)
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => locateCustomerNow(false)}
                          className="text-[11px] font-bold text-emerald-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Crosshair className="w-3 h-3" />
                          GPS
                        </button>
                        <span className="text-slate-300">|</span>
                        <button
                          type="button"
                          onClick={() => setMapPickMode('pickup')}
                          className={`text-[11px] font-bold cursor-pointer ${
                            mapPickMode === 'pickup' ? 'text-emerald-900 underline' : 'text-slate-600 hover:text-[#13202C]'
                          }`}
                        >
                          تعديل من الخريطة
                        </button>
                      </div>
                    </div>
                    <input
                      type="text"
                      value={pickupLabel}
                      onChange={(e) => setPickupLabel(e.target.value)}
                      placeholder="اضغط تحديد موقعي أو اختر على الخريطة"
                      className="w-full bg-white px-3 py-2 rounded-lg border border-slate-200 text-xs text-[#13202C]"
                    />
                  </div>

                  <div
                    className={`p-3 rounded-xl border transition-colors ${
                      mapPickMode === 'dropoff'
                        ? 'border-[#C86D24] bg-amber-50/60'
                        : 'border-slate-200 bg-slate-50/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[11px] font-extrabold text-[#9A4E12] flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#C86D24]" />
                        الوجهة المطلوبة (داخل مطروح)
                      </span>
                      <button
                        type="button"
                        onClick={() => setMapPickMode('dropoff')}
                        className={`text-[11px] font-bold cursor-pointer ${
                          mapPickMode === 'dropoff' ? 'text-[#C86D24] underline' : 'text-slate-600 hover:text-[#13202C]'
                        }`}
                      >
                        تحديد من الخريطة
                      </button>
                    </div>
                    <input
                      type="text"
                      value={dropoffLabel}
                      onChange={(e) => setDropoffLabel(e.target.value)}
                      placeholder="ابحث بالأعلى أو اضغط مباشرة على الخريطة لتحديد الوجهة"
                      className="w-full bg-white px-3 py-2 rounded-lg border border-slate-200 text-xs text-[#13202C]"
                    />
                  </div>
                </div>

                {/* Live Automatic Matrouh Pricing Card */}
                <div className="rounded-xl bg-[#13202C] text-white p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-300">التسعيرة التلقائية — مطروح</span>
                    <span className="text-[11px] px-2 py-0.5 rounded bg-white/10 text-amber-300 font-bold">
                      60 ج.م / 2 كم + 15 ج.م لكل كم
                    </span>
                  </div>

                  {fareBreakdown && routeResult ? (
                    <>
                      <div className="grid grid-cols-2 gap-2 text-xs bg-white/10 rounded-xl p-2.5">
                        <div>
                          <div className="text-[10px] text-slate-300">المسافة المحسوبة</div>
                          <div className="font-mono-nums font-extrabold text-sm">
                            {fareBreakdown.distanceKm.toFixed(2)} كم
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-300">الوقت التقديري</div>
                          <div className="font-mono-nums font-extrabold text-sm">
                            ~{routeResult.durationMin} دقيقة
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1 text-xs pt-1">
                        <div className="flex items-center justify-between text-slate-200">
                          <span>كردون مطروح (حتى {fareBreakdown.cordonRadiusKm} كم)</span>
                          <span className="font-mono-nums font-bold">
                            {formatEGP(fareBreakdown.baseFareEgp)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-slate-200">
                          <span>
                            كيلومترات إضافية ({fareBreakdown.extraKm} كم × {MATROUH_CAR_PRICING.extraPerKmEgp} ج.م)
                          </span>
                          <span className="font-mono-nums font-bold">
                            {formatEGP(fareBreakdown.extraFareEgp)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between pt-2 border-t border-white/15">
                          <span className="font-extrabold text-sm">إجمالي أجرة المشوار</span>
                          <span className="font-mono-nums text-xl font-extrabold text-amber-300">
                            {formatEGP(fareBreakdown.totalFareEgp)}
                          </span>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="text-xs text-slate-300 py-2">
                      اختر الوجهة من شريط البحث أو بالضغط على الخريطة لحساب المسافة والسعر تلقائياً.
                    </div>
                  )}
                </div>

                {/* Selected specific car pill */}
                {selectedCar && (
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs flex items-center justify-between gap-2">
                    <span className="font-bold text-[#9A4E12]">
                      سيارة مفضلة: كابتن {selectedCar.driverName} ({selectedCar.carBrandModel})
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedCar(null)}
                      className="text-slate-500 hover:text-rose-700 font-bold cursor-pointer"
                    >
                      إلغاء
                    </button>
                  </div>
                )}

                {/* Phone & Notes */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      رقم موبايلك للتواصل *
                    </label>
                    <input
                      type="tel"
                      dir="ltr"
                      value={customerPhoneInput}
                      onChange={(e) => setCustomerPhoneInput(e.target.value)}
                      placeholder="01xxxxxxxxx"
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs text-end"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      ملاحظات للكابتن (اختياري)
                    </label>
                    <input
                      type="text"
                      value={rideNotes}
                      onChange={(e) => setRideNotes(e.target.value)}
                      placeholder="علامة مميزة، عدد الركاب..."
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs"
                    />
                  </div>
                </div>

                <ServicePaymentSelector
                  paymentMethod={paymentMethod}
                  onChangePaymentMethod={setPaymentMethod}
                  transferState={transferDraft}
                  onChangeTransferState={setTransferDraft}
                  amountEgp={fareBreakdown?.totalFareEgp || 0}
                  label="طريقة دفع أجرة المشوار"
                />

                {rideError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
                    {rideError}
                  </div>
                )}

                {!userUid ? (
                  <button
                    type="button"
                    onClick={onRequestAuth}
                    className="w-full py-3.5 rounded-xl bg-[#13202C] hover:bg-[#1E3346] text-white text-sm font-extrabold cursor-pointer"
                  >
                    سجّل دخولك أولاً لطلب السيارة
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={submittingRide || !pickup || !dropoff}
                    className="w-full py-3.5 rounded-xl bg-[#C86D24] hover:bg-[#B25E1C] text-white text-sm font-extrabold shadow-md inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55"
                  >
                    {submittingRide ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    <span>
                      {fareBreakdown
                        ? `اطلب السيارة الآن (${formatEGP(fareBreakdown.totalFareEgp)})`
                        : 'اختر الوجهة لطلب السيارة'}
                    </span>
                  </button>
                )}
              </form>
            )}

            {/* Post-Ride Arrival Confirmation & Rating Prompt */}
            {unratedCompletedRide && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 space-y-3">
                <SanadCarTripStatusIndicator
                  mode="local"
                  viewerRole="customer"
                  ride={unratedCompletedRide}
                  compact
                />
                <div className="flex items-center gap-2 text-sm font-extrabold text-[#13202C]">
                  <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
                  <span>قيّم رحلتك الأخيرة مع كابتن {unratedCompletedRide.driverName}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRatingStars(star)}
                      className="p-1 cursor-pointer"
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
                  placeholder="ملاحظة اختيارية عن مستوى الخدمة..."
                  className="w-full px-3 py-2 rounded-xl border border-amber-200 bg-white text-xs"
                />
                <button
                  type="button"
                  disabled={submittingRating}
                  onClick={() => void handleSubmitRideRating(unratedCompletedRide)}
                  className="w-full py-2.5 rounded-xl bg-[#13202C] text-white text-xs font-extrabold cursor-pointer"
                >
                  {submittingRating ? 'جاري إرسال التقييم...' : 'إرسال التقييم'}
                </button>
              </div>
            )}

            {/* Customer Past Rides History */}
            {customerRides.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
                <h3 className="text-xs font-extrabold text-[#13202C] flex items-center gap-1.5">
                  <History className="w-4 h-4 text-[#C86D24]" />
                  <span>سجل مشاويري ({customerRides.length})</span>
                </h3>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {customerRides.slice(0, 6).map((ride) => {
                    const meta = CAR_RIDE_STATUS_META[ride.status];
                    return (
                      <div
                        key={ride.id}
                        className="p-2.5 rounded-xl border border-slate-100 bg-slate-50 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-nums font-bold text-[#13202C]">
                            #{ride.rideNumber}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded border ${meta.bgClass} ${meta.textClass}`}
                          >
                            {meta.label}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-600 truncate">
                          إلى: {ride.dropoffLabel}
                        </div>
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-500">
                            {ride.distanceKm.toFixed(1)} كم
                            {ride.driverName ? ` • كابتن ${ride.driverName}` : ''}
                          </span>
                          <span className="font-mono-nums font-extrabold text-[#C86D24]">
                            {formatEGP(ride.totalFareEgp)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============================================================
          TAB 2A: SANAD BEACHES & AQUA PARKS (سند شواطئ)
          ============================================================ */}
      {activeTab === 'beaches' && (
        <SanadCarBeachesPanel
          userUid={userUid}
          userDisplayName={userDisplayName}
          userProfile={userProfile}
          onRequestAuth={onRequestAuth}
        />
      )}

      {/* ============================================================
          TAB 2B: INTER-GOVERNORATE PRIVATE SEDAN TRIPS (توصيل للمحافظات)
          ============================================================ */}
      {activeTab === 'intercity' && (
        <SanadCarIntercityPanel
          userUid={userUid}
          userDisplayName={userDisplayName}
          userProfile={userProfile}
          onRequestAuth={onRequestAuth}
        />
      )}

      {/* ============================================================
          TAB 3: DRIVER ONBOARDING («انضم كصاحب سيارة») & SHIFT COCKPIT
          ============================================================ */}
      {activeTab === 'driver' && (
        <div className="space-y-5">
          {!userUid ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-4 max-w-xl mx-auto">
              <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 text-[#C86D24] flex items-center justify-center mx-auto">
                <Car className="w-7 h-7" />
              </div>
              <h2 className="text-lg font-extrabold text-[#13202C]">انضم كصاحب سيارة في سند كار</h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                سجّل دخولك أولاً لتقديم بيانات سيارتك. بعد موافقة المشرفين يمكنك تفعيل الوردية والظهور مباشرة على خريطة مطروح واستقبال المشاوير في أي وقت.
              </p>
              <button
                type="button"
                onClick={onRequestAuth}
                className="px-6 py-3 rounded-xl bg-[#13202C] hover:bg-[#1E3346] text-white text-sm font-extrabold cursor-pointer"
              >
                تسجيل الدخول / إنشاء حساب
              </button>
            </div>
          ) : !driverProfileLoaded ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 flex items-center justify-center gap-2">
              <Loader2 className="w-5 h-5 animate-spin text-[#C86D24]" />
              <span>جاري تحميل بيانات الكابتن...</span>
            </div>
          ) : !myDriverProfile || myDriverProfile.status === 'rejected' ? (
            /* Car Owner Registration Form */
            <div className="max-w-2xl mx-auto rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm space-y-5">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-extrabold">
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>بوابة أصحاب السيارات — محافظة مطروح</span>
                </div>
                <h2 className="text-xl font-extrabold text-[#13202C]">
                  {myDriverProfile?.status === 'rejected'
                    ? 'تعديل وإعادة إرسال طلب السيارة'
                    : 'انضم كصاحب سيارة في سند كار'}
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  أدخل بياناتك وبيانات سيارتك ليتم مراجعتها واعتمادها من المشرفين. فور الموافقة ستظهر لك لوحة التحكم الكاملة بزر «تفعيل الوردية» و«إغلاق الوردية».
                </p>
              </div>

              {myDriverProfile?.status === 'rejected' && myDriverProfile.rejectionReason && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
                  سبب الرفض السابق: {myDriverProfile.rejectionReason}
                </div>
              )}

              {driverFeedback && (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold">
                  {driverFeedback}
                </div>
              )}

              {driverError && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
                  {driverError}
                </div>
              )}

              <form onSubmit={handleSubmitDriverApplication} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-[#13202C] mb-1">
                      الاسم الكامل لصاحب السيارة *
                    </label>
                    <input
                      type="text"
                      required
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="الاسم ثلاثي"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#13202C] mb-1">
                      رقم الموبايل (واتساب ومكالمات) *
                    </label>
                    <input
                      type="tel"
                      dir="ltr"
                      required
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      placeholder="01xxxxxxxxx"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-end"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#13202C] mb-1">
                      نوع وموديل السيارة *
                    </label>
                    <input
                      type="text"
                      required
                      value={regCarModel}
                      onChange={(e) => setRegCarModel(e.target.value)}
                      placeholder="مثال: نيسان صني / هيونداي النترا"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#13202C] mb-1">
                      سنة الصنع *
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      required
                      value={regCarYear}
                      onChange={(e) => setRegCarYear(e.target.value)}
                      placeholder="2022"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-end"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#13202C] mb-1">
                      لون السيارة *
                    </label>
                    <input
                      type="text"
                      required
                      value={regCarColor}
                      onChange={(e) => setRegCarColor(e.target.value)}
                      placeholder="مثال: فضي / أبيض / أسود"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#13202C] mb-1">
                      رقم اللوحة المعدنية *
                    </label>
                    <input
                      type="text"
                      required
                      value={regPlate}
                      onChange={(e) => setRegPlate(e.target.value)}
                      placeholder="مثال: ج هـ م 4821"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#13202C] mb-1">
                      رقم رخصة القيادة / السيارة (اختياري)
                    </label>
                    <input
                      type="text"
                      value={regLicense}
                      onChange={(e) => setRegLicense(e.target.value)}
                      placeholder="اختياري لتسريع المراجعة"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#13202C] mb-1">
                      نطاق التواجد الأساسي في مطروح
                    </label>
                    <input
                      type="text"
                      value={regArea}
                      onChange={(e) => setRegArea(e.target.value)}
                      placeholder="مثال: مرسى مطروح / علم الروم / الكورنيش"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#13202C] mb-1">
                    ملاحظات إضافية (اختياري)
                  </label>
                  <textarea
                    rows={2}
                    value={regNotes}
                    onChange={(e) => setRegNotes(e.target.value)}
                    placeholder="التكييف، أوقات العمل المفضلة..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submittingDriverApp}
                  className="w-full py-3.5 rounded-xl bg-[#C86D24] hover:bg-[#B25E1C] text-white text-sm font-extrabold shadow-md inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {submittingDriverApp ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ShieldCheck className="w-4 h-4" />
                  )}
                  <span>إرسال طلب الانضمام للمشرفين</span>
                </button>
              </form>
            </div>
          ) : myDriverProfile.status === 'pending' ? (
            /* Pending Supervisor Approval Card */
            <div className="max-w-xl mx-auto rounded-2xl border border-amber-200 bg-white p-6 text-center space-y-4 shadow-sm">
              <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center mx-auto">
                <Clock className="w-7 h-7" />
              </div>
              <h2 className="text-lg font-extrabold text-[#13202C]">
                طلب تسجيل سيارتك قيد مراجعة المشرفين
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                شكراً لتسجيلك في سند كار يا كابتن <strong>{myDriverProfile.driverName}</strong>. بمجرد اعتماد المشرفين لسيارتك ({myDriverProfile.carBrandModel} — لوحة {myDriverProfile.plateNumber}) ستُفتح لك لوحة الكابتن تلقائياً هنا لتفعيل الوردية والظهور على الخريطة.
              </p>
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-extrabold">
                <span>{CAR_DRIVER_STATUS_META.pending.label}</span>
              </div>
            </div>
          ) : myDriverProfile.status === 'suspended' || !myDriverProfile.active ? (
            <div className="max-w-xl mx-auto rounded-2xl border border-slate-300 bg-white p-6 text-center space-y-3">
              <AlertTriangle className="w-8 h-8 text-rose-600 mx-auto" />
              <h2 className="text-base font-extrabold text-[#13202C]">حساب السيارة موقوف مؤقتاً</h2>
              <p className="text-xs text-slate-600">
                يرجى التواصل مع إدارة وإشراف سند لإعادة تفعيل حساب سيارتك على الخريطة.
              </p>
            </div>
          ) : (
            /* APPROVED DRIVER LIVE SHIFT COCKPIT */
            <div className="space-y-5">
              {/* Prominent Shift Activation Bar */}
              <div
                className={`rounded-2xl p-5 border-2 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4 transition-colors ${
                  myDriverProfile.isOnline
                    ? 'bg-emerald-50/90 border-emerald-400'
                    : 'bg-white border-slate-200'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold ${
                        myDriverProfile.isOnline
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      <Radio className={`w-3.5 h-3.5 ${myDriverProfile.isOnline ? 'animate-pulse' : ''}`} />
                      {myDriverProfile.isOnline
                        ? 'الوردية مفعّلة — سيارتك ظاهرة الآن على خريطة مطروح'
                        : 'الوردية مغلقة — سيارتك غير ظاهرة حالياً'}
                    </span>
                    <span className="text-xs font-mono-nums font-bold px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[#13202C]">
                      {myDriverProfile.carBrandModel} • {myDriverProfile.plateNumber}
                    </span>
                  </div>
                  <h2 className="text-lg font-extrabold text-[#13202C]">
                    أهلاً كابتن {myDriverProfile.driverName}
                  </h2>
                  <p className="text-xs text-slate-600">
                    اضغط «تفعيل الوردية» في أي وقت لتظهر سيارتك على الخريطة للعملاء، واضغط «اقفل الوردية» عند الانتهاء.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  {!myDriverProfile.isOnline ? (
                    <button
                      type="button"
                      disabled={driverBusy}
                      onClick={() => void handleToggleDriverShift(true)}
                      className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold shadow-lg cursor-pointer disabled:opacity-60"
                    >
                      {driverBusy ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : (
                        <Power className="w-5 h-5" />
                      )}
                      <span>تفعيل الوردية (متاح على الخريطة)</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={driverBusy}
                      onClick={() => void handleToggleDriverShift(false)}
                      className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-extrabold shadow-lg cursor-pointer disabled:opacity-60"
                    >
                      {driverBusy ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : (
                        <Power className="w-5 h-5" />
                      )}
                      <span>اقفل الوردية (غير متاح)</span>
                    </button>
                  )}
                </div>
              </div>

              {driverFeedback && (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{driverFeedback}</span>
                </div>
              )}

              {driverError && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
                  {driverError}
                </div>
              )}

              {/* Driver Stats Row */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="rounded-xl bg-white border border-slate-200 p-3.5">
                  <div className="text-[11px] text-slate-500 font-bold">مشاوير مكتملة</div>
                  <div className="font-mono-nums text-xl font-extrabold text-[#13202C]">
                    {completedDriverStats.count}
                  </div>
                </div>
                <div className="rounded-xl bg-white border border-slate-200 p-3.5">
                  <div className="text-[11px] text-slate-500 font-bold">إجمالي الأجرة المحصّلة</div>
                  <div className="font-mono-nums text-xl font-extrabold text-emerald-700">
                    {formatEGP(completedDriverStats.totalEarned)}
                  </div>
                </div>
                <div className="rounded-xl bg-white border border-slate-200 p-3.5 col-span-2 sm:col-span-1">
                  <div className="text-[11px] text-slate-500 font-bold">طلبات متاحة الآن في مطروح</div>
                  <div className="font-mono-nums text-xl font-extrabold text-[#C86D24]">
                    {searchingRides.length}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Active Ride or Incoming Requests Queue */}
                <div className="lg:col-span-6 space-y-4">
                  {activeDriverRide ? (
                    <div className="rounded-2xl border-2 border-emerald-500 bg-white p-5 shadow-sm space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="text-xs text-emerald-700 font-extrabold">المشوار النشط حالياً</div>
                          <div className="font-mono-nums text-base font-extrabold text-[#13202C]">
                            #{activeDriverRide.rideNumber}
                          </div>
                        </div>
                        <span className="font-mono-nums text-lg font-extrabold text-[#C86D24]">
                          {formatEGP(activeDriverRide.totalFareEgp)}
                        </span>
                      </div>

                      <div>
                        <ProviderCollectionBadge
                          paymentMethod={activeDriverRide.paymentMethod}
                          amountEgp={activeDriverRide.totalFareEgp}
                          serviceType="car_ride"
                          requestId={activeDriverRide.id}
                        />
                      </div>

                      {/* Live Trip Status Indicator (Driver View) */}
                      <SanadCarTripStatusIndicator
                        mode="local"
                        viewerRole="driver"
                        ride={activeDriverRide}
                      />

                      {/* Live GPS Broadcast Status for Driver */}
                      <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 text-emerald-950 font-bold">
                          <Radio className="w-4 h-4 text-emerald-600 animate-pulse shrink-0" />
                          <span>بث موقعك المباشر (GPS) ظاهر للعميل على الخريطة</span>
                        </div>
                        <button
                          type="button"
                          disabled={syncingDriverGpsNow}
                          onClick={handleForceSyncDriverGpsNow}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold cursor-pointer disabled:opacity-60"
                        >
                          {syncingDriverGpsNow ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Crosshair className="w-3.5 h-3.5" />
                          )}
                          <span>تحديث موقعي الآن</span>
                        </button>
                      </div>

                      <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2 text-xs">
                        <div className="font-extrabold text-[#13202C]">
                          العميل: {activeDriverRide.customerName}
                        </div>
                        <div>
                          <strong className="text-emerald-700">الانطلاق:</strong> {activeDriverRide.pickupLabel}
                        </div>
                        <div>
                          <strong className="text-[#C86D24]">الوجهة:</strong> {activeDriverRide.dropoffLabel}
                        </div>
                        <div className="text-slate-600 font-bold">
                          المسافة: {activeDriverRide.distanceKm.toFixed(1)} كم • المدة التقديرية: ~{activeDriverRide.durationMin} د
                        </div>
                        {activeDriverRide.notes && (
                          <div className="text-amber-800 bg-amber-50 p-2 rounded-lg border border-amber-200">
                            ملاحظة العميل: {activeDriverRide.notes}
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <a
                          href={`tel:${activeDriverRide.customerPhone}`}
                          className="inline-flex items-center justify-center gap-1 min-h-[44px] py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>اتصال</span>
                        </a>
                        <a
                          href={buildWhatsAppUrl(
                            activeDriverRide.customerPhone,
                            `أهلاً بك، أنا كابتن ${myDriverProfile.driverName} من سند كار وفي طريقي إليك لطلب رقم ${activeDriverRide.rideNumber}`
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1 min-h-[44px] py-2.5 rounded-xl bg-[#13202C] hover:bg-[#1E3346] text-white text-xs font-extrabold"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>واتساب</span>
                        </a>
                        <a
                          href={`https://www.google.com/maps/dir/?api=1&destination=${
                            activeDriverRide.status === 'in_progress'
                              ? `${activeDriverRide.dropoffLat},${activeDriverRide.dropoffLng}`
                              : `${activeDriverRide.pickupLat},${activeDriverRide.pickupLng}`
                          }`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1 min-h-[44px] py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>خرائط جوجل</span>
                        </a>
                      </div>

                      {/* Trip Stage Action Button (broadcasts live update to customer) */}
                      <div className="space-y-2 pt-1">
                        {activeDriverRide.status === 'accepted' && (
                          <button
                            type="button"
                            disabled={driverBusy}
                            onClick={() => void handleDriverProgressRide(activeDriverRide, 'driver_arrived')}
                            className="w-full min-h-[48px] py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-extrabold cursor-pointer disabled:opacity-60 transition-colors"
                          >
                            وصلت لموقع العميل (Arrived) ✓
                          </button>
                        )}
                        {activeDriverRide.status === 'driver_arrived' && (
                          <button
                            type="button"
                            disabled={driverBusy}
                            onClick={() => void handleDriverProgressRide(activeDriverRide, 'in_progress')}
                            className="w-full min-h-[48px] py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-extrabold cursor-pointer disabled:opacity-60 transition-colors"
                          >
                            بدء الرحلة الآن (Trip Started) →
                          </button>
                        )}
                        {activeDriverRide.status === 'in_progress' && (
                          <button
                            type="button"
                            disabled={driverBusy}
                            onClick={() => void handleDriverProgressRide(activeDriverRide, 'completed')}
                            className="w-full min-h-[48px] py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold cursor-pointer disabled:opacity-60 transition-colors"
                          >
                            تم الوصول وإنهاء الرحلة ({formatEGP(activeDriverRide.totalFareEgp)}) ✓
                          </button>
                        )}
                        {activeDriverRide.status !== 'in_progress' && (
                          <button
                            type="button"
                            disabled={driverBusy}
                            onClick={() => void handleDriverProgressRide(activeDriverRide, 'cancelled')}
                            className="w-full min-h-[44px] py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer"
                          >
                            الاعتذار وإلغاء المشوار
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-extrabold text-[#13202C] flex items-center gap-2">
                          <Navigation className="w-4 h-4 text-[#C86D24]" />
                          <span>طلبات المشاوير الواردة ({prioritizedSearchingRides.length})</span>
                        </h3>
                      </div>

                      {!myDriverProfile.isOnline ? (
                        <div className="rounded-xl bg-slate-50 border border-slate-200 p-5 text-center text-xs text-slate-600">
                          فعّل الوردية بالأعلى لتظهر سيارتك للعملاء وتستقبل تنبيهات المشاوير الجديدة فوراً.
                        </div>
                      ) : prioritizedSearchingRides.length === 0 ? (
                        <div className="rounded-xl bg-emerald-50/50 border border-emerald-200 p-5 text-center space-y-1">
                          <div className="text-xs font-extrabold text-emerald-900">
                            أنت متاح الآن على خريطة مطروح
                          </div>
                          <div className="text-xs text-emerald-800">
                            بمجرد طلب أي عميل لسيارة سيظهر الطلب هنا فوراً مع تنبيه صوتي.
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {prioritizedSearchingRides.map((ride) => {
                            const isTargetedToMe = ride.preferredDriverId === userUid;
                            return (
                              <div
                                key={ride.id}
                                className={`rounded-xl border p-3.5 space-y-2.5 ${
                                  isTargetedToMe
                                    ? 'border-[#C86D24] bg-amber-50/50'
                                    : 'border-slate-200 bg-slate-50/60'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2">
                                    <span className="font-mono-nums text-xs font-extrabold text-[#13202C]">
                                      #{ride.rideNumber}
                                    </span>
                                    {isTargetedToMe && (
                                      <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-[#C86D24] text-white">
                                        طلبك العميل تحديداً
                                      </span>
                                    )}
                                  </div>
                                  <span className="font-mono-nums text-base font-extrabold text-emerald-700">
                                    {formatEGP(ride.totalFareEgp)}
                                  </span>
                                </div>

                                <div>
                                  <ProviderCollectionBadge
                                    paymentMethod={ride.paymentMethod}
                                    amountEgp={ride.totalFareEgp}
                                    serviceType="car_ride"
                                    requestId={ride.id}
                                    compact
                                  />
                                </div>

                                <div className="text-xs space-y-1 text-slate-700">
                                  <div>
                                    <strong className="text-emerald-700">من:</strong> {ride.pickupLabel}
                                  </div>
                                  <div>
                                    <strong className="text-[#C86D24]">إلى:</strong> {ride.dropoffLabel}
                                  </div>
                                  <div className="text-[11px] text-slate-500">
                                    العميل: {ride.customerName} • {ride.distanceKm.toFixed(1)} كم (~{ride.durationMin} دقيقة)
                                  </div>
                                </div>

                                <button
                                  type="button"
                                  disabled={driverBusy}
                                  onClick={() => void handleDriverAcceptRide(ride)}
                                  className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                                >
                                  قبول المشوار الآن ✓
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Driver Map Position Control */}
                <div className="lg:col-span-6 space-y-2.5">
                  <div className="rounded-xl bg-white border border-slate-200 p-3 text-xs text-slate-600 flex items-center justify-between gap-2">
                    <span className="font-bold text-[#13202C]">
                      موقع سيارتك الحالي على الخريطة (اضغط على الخريطة لتحديث موقعك يدوياً إن لزم)
                    </span>
                  </div>
                  <SanadCarMap
                    onlineCars={onlineCars}
                    selectedCarId={userUid}
                    onSelectCar={() => {}}
                    pickup={
                      activeDriverRide
                        ? { lat: activeDriverRide.pickupLat, lng: activeDriverRide.pickupLng }
                        : driverManualPin
                    }
                    dropoff={
                      activeDriverRide
                        ? { lat: activeDriverRide.dropoffLat, lng: activeDriverRide.dropoffLng }
                        : null
                    }
                    activeDriverLocation={driverManualPin}
                    activeDriverLabel="موقع سيارتك"
                    liveTrackingActive={Boolean(activeDriverRide)}
                    liveTrackingStage={
                      activeDriverRide
                        ? (activeDriverRide.status as SanadCarLiveStage)
                        : null
                    }
                    mapPickMode="driver_pin"
                    onMapPickPoint={(pt) => {
                      setDriverManualPin(pt);
                      if (myDriverProfile.isOnline || activeDriverRide) {
                        void syncDriverCoords(pt.lat, pt.lng, true);
                      }
                    }}
                    onOutOfMatrouhAttempt={handleOutOfMatrouh}
                    showPlacesSearch={false}
                    heightClassName="h-[340px] sm:h-[400px]"
                  />
                </div>
              </div>

              {/* Assigned Inter-Governorate Trips for this Car Owner (Shows 100% Net Driver Payout) */}
              {myDriverIntercityTrips.length > 0 && (
                <div className="rounded-2xl border border-sky-200 bg-white p-4 sm:p-5 space-y-3 shadow-xs">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm sm:text-base font-extrabold text-[#13202C] flex items-center gap-2">
                      <Compass className="w-5 h-5 text-sky-700" />
                      <span>رحلات الشواطئ والمحافظات المخصصة لك ({myDriverIntercityTrips.length})</span>
                    </h3>
                    <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                      أجرك الصافي بالكامل بدون أي خصم
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {myDriverIntercityTrips.map((trip) => {
                      const st = CAR_INTERCITY_STATUS_META[trip.status];
                      const currentStage = trip.liveTripStage || 'scheduled';
                      const isTripBusy = intercityBusyId === trip.id;
                      const isBeach = trip.serviceKind === 'beaches';
                      const vLabel =
                        SANAD_BEACH_VEHICLE_META[trip.vehicleCategory || 'sedan']?.labelAr ||
                        'سيارة ملاكي';
                      return (
                        <div
                          key={trip.id}
                          className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 text-xs shadow-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono-nums font-extrabold text-[#13202C]">
                                #{trip.requestNumber}
                              </span>
                              {isBeach && (
                                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-cyan-50 text-cyan-800 border border-cyan-200">
                                  سند شواطئ · {vLabel}
                                </span>
                              )}
                            </div>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded border ${st.bgClass} ${st.textClass}`}
                            >
                              {st.label}
                            </span>
                          </div>
                          <div className="font-extrabold text-sm text-[#13202C]">
                            {trip.pickupLocation} ← {trip.destinationGovernorate}
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-slate-600">
                            <span className="inline-flex items-center gap-1 font-mono-nums">
                              <Calendar className="w-3.5 h-3.5 text-[#C86D24]" />
                              {trip.travelDate} • {trip.travelTime}
                              {trip.returnTime ? ` ← عودة ${trip.returnTime}` : ''}
                            </span>
                            <span>
                              {trip.tripType === 'round_trip' ? 'ذهاب وعودة' : 'ذهاب فقط'} ·{' '}
                              {trip.passengersCount} راكب
                            </span>
                          </div>

                          <div>
                            <ProviderCollectionBadge
                              paymentMethod={trip.paymentMethod}
                              amountEgp={trip.customerTotalEgp}
                              serviceType="car_intercity"
                              requestId={trip.id}
                              compact
                            />
                          </div>

                          {/* Live Status Indicator for Confirmed / Completed Intercity Trip */}
                          {(trip.status === 'confirmed' || trip.status === 'completed') && (
                            <SanadCarTripStatusIndicator
                              mode="intercity"
                              viewerRole="driver"
                              intercityTrip={trip}
                            />
                          )}

                          {/* Driver One-Tap Live Progress Buttons for Confirmed Intercity Trip */}
                          {trip.status === 'confirmed' && (
                            <div className="pt-0.5">
                              {currentStage === 'scheduled' && (
                                <button
                                  type="button"
                                  disabled={isTripBusy}
                                  onClick={() =>
                                    void handleDriverProgressIntercityTrip(trip, 'on_the_way')
                                  }
                                  className="w-full min-h-[44px] py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60 transition-colors"
                                >
                                  أنا في الطريق للعميل (On the way) →
                                </button>
                              )}
                              {currentStage === 'on_the_way' && (
                                <button
                                  type="button"
                                  disabled={isTripBusy}
                                  onClick={() =>
                                    void handleDriverProgressIntercityTrip(trip, 'driver_arrived')
                                  }
                                  className="w-full min-h-[44px] py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60 transition-colors"
                                >
                                  وصلت لموقع الالتقاء (Arrived) ✓
                                </button>
                              )}
                              {currentStage === 'driver_arrived' && (
                                <button
                                  type="button"
                                  disabled={isTripBusy}
                                  onClick={() =>
                                    void handleDriverProgressIntercityTrip(trip, 'in_progress')
                                  }
                                  className="w-full min-h-[44px] py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60 transition-colors"
                                >
                                  بدء الرحلة للمحافظة (Trip Started) →
                                </button>
                              )}
                              {currentStage === 'in_progress' && (
                                <button
                                  type="button"
                                  disabled={isTripBusy}
                                  onClick={() =>
                                    void handleDriverProgressIntercityTrip(trip, 'arrived')
                                  }
                                  className="w-full min-h-[44px] py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60 transition-colors"
                                >
                                  تم الوصول وإنهاء الرحلة (Arrived) ✓
                                </button>
                              )}
                            </div>
                          )}

                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200">
                            <div>
                              <div className="text-[10px] text-slate-500">أجرك الصافي</div>
                              <div className="font-mono-nums text-sm font-extrabold text-emerald-700">
                                {formatEGP(trip.driverNetPriceEgp)}
                              </div>
                            </div>
                            {trip.status === 'confirmed' && (
                              <a
                                href={`tel:${trip.customerPhone}`}
                                className="inline-flex items-center gap-1 min-h-[40px] px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                              >
                                <Phone className="w-3.5 h-3.5" />
                                <span>اتصال بالعميل</span>
                              </a>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
