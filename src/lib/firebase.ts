import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  getAuth,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  setPersistence,
} from 'firebase/auth';
import {
  doc,
  enableNetwork,
  Firestore,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
} from 'firebase/firestore';
import { FirebaseStorage, getStorage } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';
import { getAutoLoginEnabled } from '../utils/biometricAuth';

const app = initializeApp(firebaseConfig);

// CRITICAL: Pass firebaseConfig.firestoreDatabaseId so queries target the provisioned database.
// Force HTTP long-polling (experimentalForceLongPolling) + memoryLocalCache() so buffering proxies,
// mobile ISPs, and sandboxed preview iframes never stall WebChannel streaming for 10+ seconds
// or trigger false "Could not reach Cloud Firestore backend" offline errors.
function createFirestoreInstance(): Firestore {
  try {
    return initializeFirestore(
      app,
      {
        experimentalForceLongPolling: true,
        experimentalLongPollingOptions: { timeoutSeconds: 15 },
        localCache: memoryLocalCache(),
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = createFirestoreInstance();
export const auth = getAuth(app);
auth.languageCode = 'ar';
export const storage: FirebaseStorage | null = (() => {
  try {
    return firebaseConfig.storageBucket ? getStorage(app) : null;
  } catch {
    return null;
  }
})();

export async function applyAuthPersistence(rememberMe: boolean): Promise<void> {
  try {
    if (rememberMe) {
      try {
        await setPersistence(auth, indexedDBLocalPersistence);
      } catch {
        await setPersistence(auth, browserLocalPersistence);
      }
    } else {
      await setPersistence(auth, browserSessionPersistence);
    }
  } catch {
    // Fallback gracefully if storage persistence is restricted by browser privacy mode
  }
}

// Default Firebase Web persistence is already local (IndexedDB/localStorage).
// Only override on startup if the user explicitly turned off auto-login.
if (!getAutoLoginEnabled()) {
  void applyAuthPersistence(false);
}

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

function isTransientOfflineError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = (error as { code?: unknown }).code;
  const msg = (error as { message?: unknown }).message;
  if (code === 'unavailable' || code === 'deadline-exceeded') return true;
  if (
    typeof msg === 'string' &&
    (msg.includes('client is offline') ||
      msg.includes('Could not reach Cloud Firestore backend') ||
      msg.includes('code=unavailable'))
  ) {
    return true;
  }
  return false;
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): void {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };

  // For transient network hiccups during reads/listeners, allow Firestore's built-in
  // offline cache & automatic reconnection to recover without crashing the UI.
  if (
    isTransientOfflineError(error) &&
    (operationType === OperationType.GET || operationType === OperationType.LIST)
  ) {
    console.warn('Firestore transient offline read (auto-recovering): ', JSON.stringify(errInfo));
    return;
  }

  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    void enableNetwork(db).catch(() => {});
  });
}

async function testConnection(retryAttempt = 0): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    if (typeof window !== 'undefined') {
      window.addEventListener(
        'online',
        () => {
          void enableNetwork(db)
            .catch(() => {})
            .finally(() => {
              void testConnection(0);
            });
        },
        { once: true }
      );
    }
    return;
  }

  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.visibilityState === 'visible') {
          void testConnection(0);
        }
      },
      { once: true }
    );
    return;
  }

  try {
    await auth.authStateReady();
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (isTransientOfflineError(error)) {
      if (retryAttempt < 2) {
        const delayMs = retryAttempt === 0 ? 2500 : 4500;
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        await enableNetwork(db).catch(() => {});
        return testConnection(retryAttempt + 1);
      }
      if (error instanceof Error && error.message.includes('the client is offline')) {
        console.error('Please check your Firebase configuration.');
      }
    }
  }
}

void testConnection();
