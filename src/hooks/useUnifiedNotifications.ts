import { useEffect, useMemo, useState } from 'react';
import { User as FirebaseUser } from 'firebase/auth';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { SanadNotification } from '../types';

interface UseUnifiedNotificationsParams {
  firebaseUser: FirebaseUser | null;
  isVerifiedCustomer: boolean;
  isSupervisor: boolean;
  canApartments: boolean;
  canHomeCare: boolean;
  canCleaning: boolean;
  canLaundry: boolean;
  canMobileAccessories?: boolean;
}

function toTimestampMs(v: unknown): number {
  if (!v || typeof v !== 'object') return 0;
  if ('toMillis' in v && typeof (v as { toMillis: unknown }).toMillis === 'function') {
    return (v as { toMillis: () => number }).toMillis();
  }
  if ('seconds' in v && typeof (v as { seconds: unknown }).seconds === 'number') {
    return (v as { seconds: number }).seconds * 1000;
  }
  return 0;
}

export function useUnifiedNotifications({
  firebaseUser,
  isVerifiedCustomer,
  isSupervisor,
  canApartments,
  canHomeCare,
  canCleaning,
  canLaundry,
  canMobileAccessories = false,
}: UseUnifiedNotificationsParams): SanadNotification[] {
  const [sanadUserNotifs, setSanadUserNotifs] = useState<SanadNotification[]>([]);
  const [sanadScopeNotifs, setSanadScopeNotifs] = useState<SanadNotification[]>([]);

  useEffect(() => {
    if (!firebaseUser || (!isVerifiedCustomer && !isSupervisor)) {
      setSanadUserNotifs([]);
      setSanadScopeNotifs([]);
      return;
    }

    const qPersonal = query(
      collection(db, 'sanadNotifications'),
      where('recipientUid', '==', firebaseUser.uid),
      limit(60)
    );
    const unsubPersonal = onSnapshot(
      qPersonal,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<SanadNotification, 'id'>),
        }));
        setSanadUserNotifs(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'sanadNotifications');
      }
    );

    let unsubScope: (() => void) | null = null;
    if (isSupervisor) {
      const allowedScopes: string[] = ['all_supervisors'];
      if (canApartments) allowedScopes.push('sanad_apartments');
      if (canHomeCare) allowedScopes.push('sanad_home_care');
      if (canCleaning) allowedScopes.push('sanad_cleaning');
      if (canLaundry) allowedScopes.push('sanad_laundry');
      if (canMobileAccessories) allowedScopes.push('mobile_accessories');
      const qScope = query(
        collection(db, 'sanadNotifications'),
        where('recipientScope', 'in', allowedScopes),
        limit(60)
      );
      unsubScope = onSnapshot(
        qScope,
        (snap) => {
          const list = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<SanadNotification, 'id'>),
          }));
          setSanadScopeNotifs(list);
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, 'sanadNotifications');
        }
      );
    } else {
      setSanadScopeNotifs([]);
    }

    return () => {
      unsubPersonal();
      unsubScope?.();
    };
  }, [
    firebaseUser,
    isVerifiedCustomer,
    isSupervisor,
    canApartments,
    canHomeCare,
    canCleaning,
    canLaundry,
    canMobileAccessories,
  ]);

  return useMemo(() => {
    const map = new Map<string, SanadNotification>();
    for (const n of sanadUserNotifs) map.set(n.id, n);
    for (const n of sanadScopeNotifs) map.set(n.id, n);
    return Array.from(map.values())
      .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt))
      .slice(0, 50);
  }, [sanadUserNotifs, sanadScopeNotifs]);
}
