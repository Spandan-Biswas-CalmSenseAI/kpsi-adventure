import { initializeApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaV3Provider, type AppCheck } from 'firebase/app-check';
import { getAuth, onAuthStateChanged, signInAnonymously } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

// Private module closure for App Check instance & pending auth promise
let appCheckInstance: AppCheck | null = null;
let authReadyPromise: Promise<string | null> | null = null;

const configuredSiteKey = String(
  (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_RECAPTCHA_SITE_KEY ||
    firebaseConfig.recaptchaSiteKey ||
    '',
).trim();

if (typeof window !== 'undefined' && configuredSiteKey.length > 0) {
  try {
    appCheckInstance = initializeAppCheck(app, {
      provider: new ReCaptchaV3Provider(configuredSiteKey),
      isTokenAutoRefreshEnabled: true,
    });
  } catch (err) {
    console.warn('Firebase App Check initialization skipped:', err);
  }
}

export function isAppCheckActive(): boolean {
  return appCheckInstance !== null;
}

/**
 * Ensures the client has an active Firebase Auth session (Anonymous Auth) so
 * Firestore Security Rules can verify ownership and block unauthenticated API writes.
 */
export async function ensureAnonymousAuth(): Promise<string | null> {
  if (auth.currentUser?.uid) {
    return auth.currentUser.uid;
  }
  if (authReadyPromise) {
    return authReadyPromise;
  }

  authReadyPromise = new Promise<string | null>((resolve) => {
    let settled = false;
    const finish = (uid: string | null) => {
      if (settled) return;
      settled = true;
      resolve(uid);
    };

    const unsub = onAuthStateChanged(
      auth,
      async (user) => {
        unsub();
        if (user?.uid) {
          finish(user.uid);
          return;
        }
        try {
          const cred = await signInAnonymously(auth);
          finish(cred.user?.uid ?? null);
        } catch {
          // Graceful fallback if Anonymous Auth isn't toggled on yet in Firebase Console
          finish(null);
        }
      },
      () => {
        finish(null);
      },
    );

    window.setTimeout(() => {
      finish(auth.currentUser?.uid ?? null);
    }, 3500);
  }).finally(() => {
    authReadyPromise = null;
  });

  return authReadyPromise;
}

// Proactively initiate Anonymous Auth on startup
if (typeof window !== 'undefined') {
  void ensureAnonymousAuth();
}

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

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();
