import { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  CLEANING_PACKAGES_META,
  CLEANING_STATUS_META,
  type CleaningRequest,
  type CleaningStatus,
  HOME_CARE_STATUS_META,
  type HomeCareRequest,
  type HomeCareStatus,
  LAUNDRY_STATUS_META,
  type LaundryRequest,
  type LaundryStatus,
} from '../types';
import {
  getNotificationPermissionState,
  playAdminAlertChime,
  showCleaningStatusNotification,
  showHomeCareStatusNotification,
  showLaundryStatusNotification,
  showNewCleaningRequestNotification,
  showNewHomeCareRequestNotification,
  showNewLaundryRequestNotification,
} from '../utils/mobileNotifications';

export interface UseHomeServicesRealtimeParams {
  firebaseUser: User | null;
  isVerifiedCustomer: boolean;
  canHomeCare: boolean;
  canCleaning: boolean;
  canLaundry: boolean;
  watchHomeCareService: boolean;
  watchCleaningService: boolean;
  watchLaundryService: boolean;
}

/**
 * Encapsulates bounded real-time supervisor badge listeners and customer
 * status-update toast listeners for Home Care, Cleaning, and Laundry services.
 */
export function useHomeServicesRealtime({
  firebaseUser,
  isVerifiedCustomer,
  canHomeCare,
  canCleaning,
  canLaundry,
  watchHomeCareService,
  watchCleaningService,
  watchLaundryService,
}: UseHomeServicesRealtimeParams) {
  // Home Care
  const [pendingHomeCareCount, setPendingHomeCareCount] = useState(0);
  const [liveHomeCareSupToast, setLiveHomeCareSupToast] = useState<HomeCareRequest | null>(null);
  const [liveHomeCareCustomerToast, setLiveHomeCareCustomerToast] =
    useState<HomeCareRequest | null>(null);
  const knownHomeCareSupIdsRef = useRef<Set<string> | null>(null);
  const knownHomeCareCustomerStatusesRef = useRef<Map<string, HomeCareStatus> | null>(null);

  // Cleaning
  const [pendingCleaningCount, setPendingCleaningCount] = useState(0);
  const [liveCleaningSupToast, setLiveCleaningSupToast] = useState<CleaningRequest | null>(null);
  const [liveCleaningCustomerToast, setLiveCleaningCustomerToast] =
    useState<CleaningRequest | null>(null);
  const knownCleaningSupIdsRef = useRef<Set<string> | null>(null);
  const knownCleaningCustomerStatusesRef = useRef<Map<string, CleaningStatus> | null>(null);

  // Laundry & Carpets
  const [pendingLaundryCount, setPendingLaundryCount] = useState(0);
  const [liveLaundrySupToast, setLiveLaundrySupToast] = useState<LaundryRequest | null>(null);
  const [liveLaundryCustomerToast, setLiveLaundryCustomerToast] =
    useState<LaundryRequest | null>(null);
  const knownLaundrySupIdsRef = useRef<Set<string> | null>(null);
  const knownLaundryCustomerStatusesRef = useRef<Map<string, LaundryStatus> | null>(null);

  // 1A. Home Care: Supervisor Pending Requests
  useEffect(() => {
    if (!firebaseUser || !canHomeCare) {
      setPendingHomeCareCount(0);
      knownHomeCareSupIdsRef.current = null;
      return;
    }
    const qHomeCareSup = query(
      collection(db, 'homeCareRequests'),
      where('status', '==', 'pending_review'),
      limit(60)
    );
    const unsub = onSnapshot(
      qHomeCareSup,
      (snap) => {
        const list: HomeCareRequest[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<HomeCareRequest, 'id'>),
        }));
        setPendingHomeCareCount(list.length);
        const nextIds = new Set(list.map((r) => r.id));
        if (knownHomeCareSupIdsRef.current !== null) {
          const prevIds = knownHomeCareSupIdsRef.current;
          const newlyArrived = list.filter((r) => !prevIds.has(r.id));
          if (newlyArrived.length > 0) {
            const first = newlyArrived[0];
            setLiveHomeCareSupToast(first);
            playAdminAlertChime();
            if (getNotificationPermissionState() === 'granted') {
              void showNewHomeCareRequestNotification({
                id: first.id,
                requestNumber: first.requestNumber,
                patientName: first.patientName,
                cityArea: first.cityArea,
                urgency: first.urgency,
              });
            }
          }
        }
        knownHomeCareSupIdsRef.current = nextIds;
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'homeCareRequests')
    );
    return () => unsub();
  }, [firebaseUser, canHomeCare]);

  useEffect(() => {
    if (!liveHomeCareSupToast) return;
    const t = window.setTimeout(() => setLiveHomeCareSupToast(null), 16000);
    return () => window.clearTimeout(t);
  }, [liveHomeCareSupToast]);

  // 1B. Home Care: Customer Status Updates
  useEffect(() => {
    if (!firebaseUser || !isVerifiedCustomer || !watchHomeCareService) {
      knownHomeCareCustomerStatusesRef.current = null;
      return;
    }
    const qMine = query(
      collection(db, 'homeCareRequests'),
      where('customerId', '==', firebaseUser.uid),
      limit(25)
    );
    const unsub = onSnapshot(
      qMine,
      (snap) => {
        const list: HomeCareRequest[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<HomeCareRequest, 'id'>),
        }));
        const nextMap = new Map<string, HomeCareStatus>();
        list.forEach((r) => nextMap.set(r.id, r.status));
        if (knownHomeCareCustomerStatusesRef.current !== null) {
          const prevMap = knownHomeCareCustomerStatusesRef.current;
          const changed = list.filter((r) => {
            const prev = prevMap.get(r.id);
            return prev && prev !== r.status && r.status !== 'pending_review';
          });
          if (changed.length > 0) {
            const latest = changed[0];
            setLiveHomeCareCustomerToast(latest);
            playAdminAlertChime();
            if (getNotificationPermissionState() === 'granted') {
              void showHomeCareStatusNotification({
                id: latest.id,
                requestNumber: latest.requestNumber,
                statusLabel: HOME_CARE_STATUS_META[latest.status].labelAr,
                assignedNurseName: latest.assignedNurseName,
              });
            }
          }
        }
        knownHomeCareCustomerStatusesRef.current = nextMap;
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'homeCareRequests')
    );
    return () => unsub();
  }, [firebaseUser, isVerifiedCustomer, watchHomeCareService]);

  useEffect(() => {
    if (!liveHomeCareCustomerToast) return;
    const t = window.setTimeout(() => setLiveHomeCareCustomerToast(null), 16000);
    return () => window.clearTimeout(t);
  }, [liveHomeCareCustomerToast]);

  // 2A. Cleaning: Supervisor Pending Requests
  useEffect(() => {
    if (!firebaseUser || !canCleaning) {
      setPendingCleaningCount(0);
      knownCleaningSupIdsRef.current = null;
      return;
    }
    const qCleaningSup = query(
      collection(db, 'cleaningRequests'),
      where('status', '==', 'pending_review'),
      limit(60)
    );
    const unsub = onSnapshot(
      qCleaningSup,
      (snap) => {
        const list: CleaningRequest[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<CleaningRequest, 'id'>),
        }));
        setPendingCleaningCount(list.length);
        const nextIds = new Set(list.map((r) => r.id));
        if (knownCleaningSupIdsRef.current !== null) {
          const prevIds = knownCleaningSupIdsRef.current;
          const newlyArrived = list.filter((r) => !prevIds.has(r.id));
          if (newlyArrived.length > 0) {
            const first = newlyArrived[0];
            setLiveCleaningSupToast(first);
            playAdminAlertChime();
            if (getNotificationPermissionState() === 'granted') {
              const pkgTitle =
                CLEANING_PACKAGES_META.find((p) => p.id === first.packageType)?.titleAr ||
                'خدمة تنظيف';
              void showNewCleaningRequestNotification({
                id: first.id,
                requestNumber: first.requestNumber,
                packageTitle: pkgTitle,
                customerName: first.customerName,
                cityArea: first.cityArea,
              });
            }
          }
        }
        knownCleaningSupIdsRef.current = nextIds;
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'cleaningRequests')
    );
    return () => unsub();
  }, [firebaseUser, canCleaning]);

  useEffect(() => {
    if (!liveCleaningSupToast) return;
    const t = window.setTimeout(() => setLiveCleaningSupToast(null), 16000);
    return () => window.clearTimeout(t);
  }, [liveCleaningSupToast]);

  // 2B. Cleaning: Customer Status Updates & Handover Photos
  useEffect(() => {
    if (!firebaseUser || !isVerifiedCustomer || !watchCleaningService) {
      knownCleaningCustomerStatusesRef.current = null;
      return;
    }
    const qMine = query(
      collection(db, 'cleaningRequests'),
      where('customerId', '==', firebaseUser.uid),
      limit(25)
    );
    const unsub = onSnapshot(
      qMine,
      (snap) => {
        const list: CleaningRequest[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<CleaningRequest, 'id'>),
        }));
        const nextMap = new Map<string, CleaningStatus>();
        list.forEach((r) => nextMap.set(r.id, r.status));
        if (knownCleaningCustomerStatusesRef.current !== null) {
          const prevMap = knownCleaningCustomerStatusesRef.current;
          const changed = list.filter((r) => {
            const prev = prevMap.get(r.id);
            return prev && prev !== r.status && r.status !== 'pending_review';
          });
          if (changed.length > 0) {
            const latest = changed[0];
            setLiveCleaningCustomerToast(latest);
            playAdminAlertChime();
            if (getNotificationPermissionState() === 'granted') {
              void showCleaningStatusNotification({
                id: latest.id,
                requestNumber: latest.requestNumber,
                statusLabel: CLEANING_STATUS_META[latest.status].labelAr,
                hasPhotos: (latest.completionPhotoUrls?.length || 0) > 0,
              });
            }
          }
        }
        knownCleaningCustomerStatusesRef.current = nextMap;
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'cleaningRequests')
    );
    return () => unsub();
  }, [firebaseUser, isVerifiedCustomer, watchCleaningService]);

  useEffect(() => {
    if (!liveCleaningCustomerToast) return;
    const t = window.setTimeout(() => setLiveCleaningCustomerToast(null), 16000);
    return () => window.clearTimeout(t);
  }, [liveCleaningCustomerToast]);

  // 3A. Laundry & Carpets: Supervisor Pending Orders + Partner Applications
  useEffect(() => {
    if (!firebaseUser || !canLaundry) {
      setPendingLaundryCount(0);
      knownLaundrySupIdsRef.current = null;
      return;
    }
    let pendingOrdersCnt = 0;
    let pendingProvidersCnt = 0;
    const syncTotal = () => setPendingLaundryCount(pendingOrdersCnt + pendingProvidersCnt);

    const qLaundrySup = query(
      collection(db, 'laundryRequests'),
      where('status', '==', 'pending_review'),
      limit(60)
    );
    const unsubReqs = onSnapshot(
      qLaundrySup,
      (snap) => {
        const list: LaundryRequest[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<LaundryRequest, 'id'>),
        }));
        pendingOrdersCnt = list.length;
        syncTotal();
        const nextIds = new Set(list.map((r) => r.id));
        if (knownLaundrySupIdsRef.current !== null) {
          const prevIds = knownLaundrySupIdsRef.current;
          const newlyArrived = list.filter((r) => !prevIds.has(r.id));
          if (newlyArrived.length > 0) {
            const first = newlyArrived[0];
            setLiveLaundrySupToast(first);
            playAdminAlertChime();
            if (getNotificationPermissionState() === 'granted') {
              const serviceLabel =
                first.serviceCategory === 'carpets'
                  ? 'غسيل سجاد وموكيت'
                  : first.serviceCategory === 'clothes'
                    ? 'دراي كلين وملابس'
                    : 'سجاد + دراي كلين وملابس';
              void showNewLaundryRequestNotification({
                id: first.id,
                requestNumber: first.requestNumber,
                serviceLabel,
                customerName: first.customerName,
                cityArea: first.cityArea,
                totalEgp: first.customerTotalEgp,
              });
            }
          }
        }
        knownLaundrySupIdsRef.current = nextIds;
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'laundryRequests')
    );

    const qLaundryPrv = query(
      collection(db, 'laundryProviders'),
      where('status', '==', 'pending'),
      limit(60)
    );
    const unsubPrv = onSnapshot(
      qLaundryPrv,
      (snap) => {
        pendingProvidersCnt = snap.size;
        syncTotal();
      },
      () => {
        pendingProvidersCnt = 0;
        syncTotal();
      }
    );

    return () => {
      unsubReqs();
      unsubPrv();
    };
  }, [firebaseUser, canLaundry]);

  useEffect(() => {
    if (!liveLaundrySupToast) return;
    const t = window.setTimeout(() => setLiveLaundrySupToast(null), 16000);
    return () => window.clearTimeout(t);
  }, [liveLaundrySupToast]);

  // 3B. Laundry & Carpets: Customer Status Updates
  useEffect(() => {
    if (!firebaseUser || !isVerifiedCustomer || !watchLaundryService) {
      knownLaundryCustomerStatusesRef.current = null;
      return;
    }
    const qMine = query(
      collection(db, 'laundryRequests'),
      where('customerId', '==', firebaseUser.uid),
      limit(25)
    );
    const unsub = onSnapshot(
      qMine,
      (snap) => {
        const list: LaundryRequest[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<LaundryRequest, 'id'>),
        }));
        const nextMap = new Map<string, LaundryStatus>();
        list.forEach((r) => nextMap.set(r.id, r.status));
        if (knownLaundryCustomerStatusesRef.current !== null) {
          const prevMap = knownLaundryCustomerStatusesRef.current;
          const changed = list.filter((r) => {
            const prev = prevMap.get(r.id);
            return prev && prev !== r.status && r.status !== 'pending_review';
          });
          if (changed.length > 0) {
            const latest = changed[0];
            setLiveLaundryCustomerToast(latest);
            playAdminAlertChime();
            if (getNotificationPermissionState() === 'granted') {
              void showLaundryStatusNotification({
                id: latest.id,
                requestNumber: latest.requestNumber,
                status: latest.status,
                statusLabel: LAUNDRY_STATUS_META[latest.status].labelAr,
                courierName:
                  latest.status === 'return_dispatched'
                    ? latest.returnCourierName
                    : latest.pickupCourierName,
              });
            }
          }
        }
        knownLaundryCustomerStatusesRef.current = nextMap;
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'laundryRequests')
    );
    return () => unsub();
  }, [firebaseUser, isVerifiedCustomer, watchLaundryService]);

  useEffect(() => {
    if (!liveLaundryCustomerToast) return;
    const t = window.setTimeout(() => setLiveLaundryCustomerToast(null), 16000);
    return () => window.clearTimeout(t);
  }, [liveLaundryCustomerToast]);

  return {
    pendingHomeCareCount,
    liveHomeCareSupToast,
    setLiveHomeCareSupToast,
    liveHomeCareCustomerToast,
    setLiveHomeCareCustomerToast,
    pendingCleaningCount,
    liveCleaningSupToast,
    setLiveCleaningSupToast,
    liveCleaningCustomerToast,
    setLiveCleaningCustomerToast,
    pendingLaundryCount,
    liveLaundrySupToast,
    setLiveLaundrySupToast,
    liveLaundryCustomerToast,
    setLiveLaundryCustomerToast,
  };
}
