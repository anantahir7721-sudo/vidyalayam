import { Unsubscribe } from 'firebase/firestore';
import { auth } from './config';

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

export function buildFirestoreErrorInfo(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  return {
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
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo = buildFirestoreErrorInfo(error, operationType, path);
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function isRecoverableWatchError(error: any): boolean {
  const code = String(error?.code || '').toLowerCase();
  const msg = String(error?.message || error || '').toLowerCase();
  return (
    msg.includes('target id already exists') ||
    code === 'already-exists' ||
    code === 'unavailable' ||
    code === 'aborted' ||
    code === 'deadline-exceeded' ||
    code === 'internal' ||
    code === 'unknown' ||
    msg.includes('could not reach cloud firestore')
  );
}

/**
 * Wraps a Firestore onSnapshot listener factory with automatic recovery for
 * transient Watch stream errors (such as "Target ID already exists" on mobile
 * network transitions) without leaking uncaught errors or killing live sync.
 */
export function resilientOnSnapshot(
  attachListener: (onError: (err: any) => void, markHealthy: () => void) => Unsubscribe,
  options: {
    label: string;
    operationType: OperationType;
    path: string | null;
    onFallback?: (err: any) => void;
    maxRetries?: number;
  }
): Unsubscribe {
  let isDisposed = false;
  let currentUnsub: Unsubscribe | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let retryCount = 0;
  const maxRetries = options.maxRetries ?? 6;

  const markHealthy = () => {
    retryCount = 0;
  };

  const cleanupCurrent = () => {
    if (currentUnsub) {
      try {
        currentUnsub();
      } catch {}
      currentUnsub = null;
    }
  };

  const start = () => {
    if (isDisposed) return;
    cleanupCurrent();

    currentUnsub = attachListener(
      (err: any) => {
        if (isDisposed) return;

        if (isRecoverableWatchError(err) && retryCount < maxRetries) {
          retryCount += 1;
          const delayMs = Math.min(3500, 250 * retryCount);
          console.warn(
            `[Firestore] ${options.label} transient stream notice (${err?.message || err?.code || 'unknown'}). Re-attaching in ${delayMs}ms (attempt ${retryCount}/${maxRetries}).`
          );
          if (options.onFallback) {
            try {
              options.onFallback(err);
            } catch {}
          }
          cleanupCurrent();
          if (retryTimer) clearTimeout(retryTimer);
          retryTimer = setTimeout(() => {
            retryTimer = null;
            if (!isDisposed) start();
          }, delayMs);
          return;
        }

        // Non-recoverable error (e.g., permission-denied) or retries exhausted
        if (options.onFallback) {
          try {
            options.onFallback(err);
          } catch {}
        }
        const info = buildFirestoreErrorInfo(err, options.operationType, options.path);
        console.warn(`[Firestore] ${options.label} listener notice:`, JSON.stringify(info));
      },
      markHealthy
    );
  };

  start();

  return () => {
    isDisposed = true;
    if (retryTimer) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
    cleanupCurrent();
  };
}
