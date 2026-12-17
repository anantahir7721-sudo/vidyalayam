import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  Firestore,
  memoryLocalCache,
  enableNetwork,
  disableNetwork,
  setLogLevel,
} from 'firebase/firestore';
import firebaseConfigData from '../../firebase-applet-config.json';
import { isNativeApp } from '../utils/apiConfig';

// Intercept and handle benign Firestore offline / 10s backend connection notices gracefully
if (typeof console !== 'undefined') {
  const originalConsoleError = console.error;
  console.error = (...args: any[]) => {
    const message = args.map(arg => (typeof arg === 'string' ? arg : (arg?.message || ''))).join(' ');
    if (
      message.includes('Could not reach Cloud Firestore backend') ||
      message.includes("Backend didn't respond within 10 seconds") ||
      message.includes('client will operate in offline mode')
    ) {
      // Benign network latency / offline notice - keep in console as info without triggering runtime error
      console.info('[Firestore]', ...args);
      return;
    }
    originalConsoleError.apply(console, args);
  };
}

// Silence non-fatal Firestore network transition warnings
try {
  setLogLevel('silent');
} catch {}

// Firebase configuration loaded from provisioned project
export const firebaseConfig = {
  apiKey: firebaseConfigData.apiKey,
  authDomain: firebaseConfigData.authDomain,
  projectId: firebaseConfigData.projectId,
  storageBucket: firebaseConfigData.storageBucket,
  messagingSenderId: firebaseConfigData.messagingSenderId,
  appId: firebaseConfigData.appId,
  measurementId: firebaseConfigData.measurementId,
};

// Initialize Firebase App
export const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// Initialize Firebase Authentication
export const auth = getAuth(app);

// Initialize Cloud Firestore strictly using the AI Studio named database ID
export const projectId = firebaseConfigData.projectId;
export const FIRESTORE_DATABASE_ID = firebaseConfigData.firestoreDatabaseId || 'ai-studio-f31f93ae-44ec-4b38-97ab-6ff71ff82da1';

// Clear any stale local preference to prevent switching away from the named database
if (typeof window !== 'undefined') {
  try {
    localStorage.removeItem('gs_active_database_id');
  } catch {}
}

/**
 * The single, consistent Firestore database instance for the entire application.
 * On Native Android APK (Capacitor WebView), forces long-polling to eliminate stalled
 * half-open WebChannel sockets during backgrounding and 5G/Wi-Fi handovers.
 */
const nativeMobile = isNativeApp();
const transportConfig = nativeMobile
  ? { experimentalForceLongPolling: true }
  : { experimentalAutoDetectLongPolling: true };

let firestoreInstance: Firestore;
try {
  firestoreInstance = initializeFirestore(
    app,
    {
      ignoreUndefinedProperties: true,
      ...transportConfig,
      localCache: memoryLocalCache(),
    },
    FIRESTORE_DATABASE_ID
  );
} catch (e) {
  try {
    firestoreInstance = initializeFirestore(
      app,
      {
        ignoreUndefinedProperties: true,
        ...transportConfig,
      },
      FIRESTORE_DATABASE_ID
    );
  } catch (e2) {
    firestoreInstance = getFirestore(app, FIRESTORE_DATABASE_ID);
  }
}

/**
 * Actively ensure Firestore network client is running whenever online
 */
export async function ensureFirestoreOnline(): Promise<void> {
  try {
    if (firestoreInstance) {
      await enableNetwork(firestoreInstance);
    }
  } catch {
    // Harmless if already enabled
  }
}

let lastNetworkResetAt = 0;
let networkResetInFlight: Promise<void> | null = null;

/**
 * Force-cycles Firestore's network transport to break any half-open mobile TCP socket
 * that stalled while the app was backgrounded or switching networks (5G <-> Wi-Fi).
 */
export async function resetFirestoreNetwork(force = false): Promise<void> {
  if (!firestoreInstance) return;
  const now = Date.now();
  if (!force && now - lastNetworkResetAt < 6000) {
    return ensureFirestoreOnline();
  }
  if (networkResetInFlight) return networkResetInFlight;

  lastNetworkResetAt = now;
  networkResetInFlight = (async () => {
    try {
      await disableNetwork(firestoreInstance);
      await new Promise((r) => setTimeout(r, 120));
      await enableNetwork(firestoreInstance);
    } catch {
      try {
        await enableNetwork(firestoreInstance);
      } catch {}
    } finally {
      networkResetInFlight = null;
    }
  })();

  return networkResetInFlight;
}

// Automatically recover stalled mobile sockets on online, resume, or returning from background
if (typeof window !== 'undefined') {
  let hiddenAt = 0;

  const notifyResumed = (shouldResetSocket: boolean) => {
    const recovery = shouldResetSocket ? resetFirestoreNetwork() : ensureFirestoreOnline();
    recovery
      .catch(() => {})
      .finally(() => {
        try {
          window.dispatchEvent(new CustomEvent('vidyalayam_app_resumed', { detail: { reset: shouldResetSocket } }));
        } catch {}
      });
  };

  window.addEventListener('online', () => {
    notifyResumed(true);
  });

  document.addEventListener('resume', () => {
    notifyResumed(true);
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      hiddenAt = Date.now();
    } else if (document.visibilityState === 'visible') {
      const hiddenDuration = hiddenAt > 0 ? Date.now() - hiddenAt : 0;
      hiddenAt = 0;
      // If backgrounded for > 5 seconds, cycle the socket so stalled listeners recover immediately
      notifyResumed(hiddenDuration > 5000);
    }
  });
}

export const db = firestoreInstance;

export function getDb() {
  return db;
}

export function getActiveDbId(): string {
  return FIRESTORE_DATABASE_ID;
}


