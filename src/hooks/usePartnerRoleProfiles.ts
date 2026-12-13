import { useEffect, useState } from 'react';
import { User as FirebaseUser } from 'firebase/auth';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { Courier, emailToId, HrRepresentative, Merchant } from '../types';

export interface PartnerRoleProfilesState {
  myMerchant: Merchant | null;
  myMerchantLoaded: boolean;
  myCourier: Courier | null;
  myCourierLoaded: boolean;
  myHrRep: HrRepresentative | null;
  myHrRepLoaded: boolean;
  pendingCouriersCount: number;
}

export function usePartnerRoleProfiles(
  firebaseUser: FirebaseUser | null,
  canStoreOps: boolean
): PartnerRoleProfilesState {
  const [myMerchant, setMyMerchant] = useState<Merchant | null>(null);
  const [myMerchantLoaded, setMyMerchantLoaded] = useState(false);
  const [myCourier, setMyCourier] = useState<Courier | null>(null);
  const [myCourierLoaded, setMyCourierLoaded] = useState(false);
  const [myHrRep, setMyHrRep] = useState<HrRepresentative | null>(null);
  const [myHrRepLoaded, setMyHrRepLoaded] = useState(false);
  const [pendingCouriersCount, setPendingCouriersCount] = useState(0);

  // Real-Time Current User Merchant Status Listener
  useEffect(() => {
    if (!firebaseUser || !firebaseUser.email || !firebaseUser.emailVerified) {
      setMyMerchant(null);
      setMyMerchantLoaded(true);
      return;
    }

    setMyMerchantLoaded(false);
    const merchantId = emailToId(firebaseUser.email);
    const unsub = onSnapshot(
      doc(db, 'merchants', merchantId),
      (snap) => {
        if (snap.exists()) {
          setMyMerchant({ id: snap.id, ...(snap.data() as Omit<Merchant, 'id'>) });
        } else {
          setMyMerchant(null);
        }
        setMyMerchantLoaded(true);
      },
      (err) => {
        setMyMerchantLoaded(true);
        if (err.code !== 'permission-denied') {
          handleFirestoreError(err, OperationType.GET, `merchants/${merchantId}`);
        }
      }
    );

    return () => unsub();
  }, [firebaseUser]);

  // Real-Time Current User Delivery Courier & Partner HR Representative Listeners
  useEffect(() => {
    if (!firebaseUser || !firebaseUser.email || !firebaseUser.emailVerified) {
      setMyCourier(null);
      setMyCourierLoaded(true);
      setMyHrRep(null);
      setMyHrRepLoaded(true);
      return;
    }

    const roleDocId = emailToId(firebaseUser.email);
    setMyCourierLoaded(false);
    setMyHrRepLoaded(false);

    const unsubCourier = onSnapshot(
      doc(db, 'couriers', roleDocId),
      (snap) => {
        if (snap.exists()) {
          setMyCourier({ id: snap.id, ...(snap.data() as Omit<Courier, 'id'>) });
        } else {
          setMyCourier(null);
        }
        setMyCourierLoaded(true);
      },
      (err) => {
        setMyCourierLoaded(true);
        if (err.code !== 'permission-denied') {
          handleFirestoreError(err, OperationType.GET, `couriers/${roleDocId}`);
        }
      }
    );

    const unsubHr = onSnapshot(
      doc(db, 'hrRepresentatives', roleDocId),
      (snap) => {
        if (snap.exists()) {
          setMyHrRep({ id: snap.id, ...(snap.data() as Omit<HrRepresentative, 'id'>) });
        } else {
          setMyHrRep(null);
        }
        setMyHrRepLoaded(true);
      },
      (err) => {
        setMyHrRepLoaded(true);
        if (err.code !== 'permission-denied') {
          handleFirestoreError(err, OperationType.GET, `hrRepresentatives/${roleDocId}`);
        }
      }
    );

    return () => {
      unsubCourier();
      unsubHr();
    };
  }, [firebaseUser]);

  // Real-Time Pending Courier Join Requests Count (store_ops scope)
  useEffect(() => {
    if (!firebaseUser || !canStoreOps) {
      setPendingCouriersCount(0);
      return;
    }
    const q = query(collection(db, 'couriers'), where('status', '==', 'pending'));
    const unsub = onSnapshot(
      q,
      (snap) => setPendingCouriersCount(snap.size),
      (err) => {
        if (err.code !== 'permission-denied') {
          handleFirestoreError(err, OperationType.LIST, 'couriers');
        }
      }
    );
    return () => unsub();
  }, [firebaseUser, canStoreOps]);

  return {
    myMerchant,
    myMerchantLoaded,
    myCourier,
    myCourierLoaded,
    myHrRep,
    myHrRepLoaded,
    pendingCouriersCount,
  };
}
