import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  Firestore,
  memoryLocalCache,
  doc,
  getDocFromServer,
  setLogLevel,
} from 'firebase/firestore';
import firebaseConfigData from '../../firebase-applet-config.json';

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
 * Uses experimentalForceLongPolling to avoid WebChannel buffering-proxy transport
 * switches and half-open socket stalls across both proxied Web iframes and Native Android APK.
 */
const transportConfig = { experimentalForceLongPolling: true };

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
 * Firestore starts with network enabled by default and automatically recovers
 * connectivity via BrowserConnectivityMonitor. Do NOT call enableNetwork() or
 * disableNetwork() while active onSnapshot listeners are open, as Firebase JS SDK
 * resets PersistentListenStream state without closing the underlying stream
 * (causing ca9/b815 assertions and Target ID already exists errors).
 */
export async function ensureFirestoreOnline(): Promise<void> {
  // Intentionally a safe no-op; SDK manages network state automatically.
}

export async function resetFirestoreNetwork(_force = false): Promise<void> {
  // Intentionally a safe no-op; avoid tearing down live Watch streams.
}

// Validate connection on startup in browser environments without throwing on transient offline
async function testConnection() {
  if (typeof window === 'undefined') return;
  try {
    await getDocFromServer(doc(firestoreInstance, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('[Firestore] Connection check: client appears offline or unreachable.');
    }
  }
}
testConnection();

// Notify listeners to refresh stale data on online, resume, or returning from background
if (typeof window !== 'undefined') {
  let hiddenAt = 0;

  const notifyResumed = (shouldRefresh: boolean) => {
    try {
      window.dispatchEvent(
        new CustomEvent('vidyalayam_app_resumed', { detail: { reset: shouldRefresh } })
      );
    } catch {}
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
      if (hiddenDuration > 15000) {
        notifyResumed(true);
      }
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


