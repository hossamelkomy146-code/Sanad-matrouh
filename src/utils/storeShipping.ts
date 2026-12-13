import { useEffect, useState } from 'react';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { DEFAULT_STORE_SHIPPING_FEE_EGP } from './pricing';

export interface StoreShippingSettings {
  shippingFeeEgp: number;
  notes?: string;
  updatedBy?: string;
  updatedAt?: unknown;
}

export interface StoreShippingSettingsState extends StoreShippingSettings {
  isLoading: boolean;
}

export const DEFAULT_STORE_SHIPPING_SETTINGS: StoreShippingSettings = {
  shippingFeeEgp: DEFAULT_STORE_SHIPPING_FEE_EGP,
  notes: '',
};

type ShippingListener = (state: StoreShippingSettingsState) => void;

let sharedShippingState: StoreShippingSettingsState = {
  ...DEFAULT_STORE_SHIPPING_SETTINGS,
  isLoading: true,
};
const shippingListeners = new Set<ShippingListener>();
let sharedShippingUnsub: (() => void) | null = null;

function notifyShippingListeners() {
  for (const listener of shippingListeners) {
    listener(sharedShippingState);
  }
}

export function sanitizeStoreShippingFee(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num) || num < 0) return DEFAULT_STORE_SHIPPING_FEE_EGP;
  return Math.min(1000, Math.round(num));
}

function ensureSharedShippingSubscription() {
  if (sharedShippingUnsub) return;
  sharedShippingUnsub = onSnapshot(
    doc(db, 'storeSettings', 'store_shipping'),
    (snap) => {
      if (snap.exists()) {
        const data = snap.data() as Partial<StoreShippingSettings>;
        sharedShippingState = {
          shippingFeeEgp: sanitizeStoreShippingFee(data.shippingFeeEgp),
          notes: typeof data.notes === 'string' ? data.notes : '',
          updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
          updatedAt: data.updatedAt,
          isLoading: false,
        };
      } else {
        sharedShippingState = {
          ...DEFAULT_STORE_SHIPPING_SETTINGS,
          isLoading: false,
        };
      }
      notifyShippingListeners();
    },
    () => {
      sharedShippingState = {
        ...sharedShippingState,
        isLoading: false,
      };
      notifyShippingListeners();
    }
  );
}

/**
 * Shared singleton Firestore listener for `storeSettings/store_shipping`.
 * Keeps the store delivery fee (default 30 EGP, editable by the Store Operations supervisor)
 * synced live across cart, checkout, and dashboards with a single Firestore listener.
 */
export function useStoreShippingSettings(): StoreShippingSettingsState {
  const [state, setState] = useState<StoreShippingSettingsState>(sharedShippingState);

  useEffect(() => {
    shippingListeners.add(setState);
    ensureSharedShippingSubscription();
    setState(sharedShippingState);

    return () => {
      shippingListeners.delete(setState);
      if (shippingListeners.size === 0 && sharedShippingUnsub) {
        sharedShippingUnsub();
        sharedShippingUnsub = null;
      }
    };
  }, []);

  return state;
}

export async function saveStoreShippingSettings(params: {
  shippingFeeEgp: number;
  notes?: string;
  updatedBy: string;
}): Promise<void> {
  const safeFee = sanitizeStoreShippingFee(params.shippingFeeEgp);
  const safeNotes = (params.notes || '').trim().slice(0, 300);
  const safeUpdatedBy = (params.updatedBy || 'مشرف المتجر').trim().slice(0, 120) || 'مشرف المتجر';

  try {
    await setDoc(doc(db, 'storeSettings', 'store_shipping'), {
      shippingFeeEgp: safeFee,
      notes: safeNotes,
      updatedBy: safeUpdatedBy,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'storeSettings/store_shipping');
    throw err;
  }
}
