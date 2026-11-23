import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaV3Provider, type AppCheck } from 'firebase/app-check';
import { getAuth, connectAuthEmulator, type Auth } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, type Firestore } from 'firebase/firestore';
import { getRemoteConfig, type RemoteConfig } from 'firebase/remote-config';

declare global {
  interface Window {
    FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean | string;
  }
}

let cachedApp: FirebaseApp | null = null;
let cachedAppCheck: AppCheck | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;
let cachedRc: RemoteConfig | null = null;
let emulatorsConnected = false;

export interface AppCheckState {
  initialized: boolean;
  debugMode: boolean;
  hasDebugToken: boolean;
}

export function getFirebaseApp(): FirebaseApp {
  if (cachedApp) return cachedApp;
  const existing = getApps()[0];
  if (existing) {
    cachedApp = existing;
    return existing;
  }
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY;
  const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN;
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;
  const appId = import.meta.env.VITE_FIREBASE_APP_ID;

  cachedApp = initializeApp({
    apiKey: apiKey || 'demo-api-key',
    authDomain: authDomain || 'demo-carecircle.firebaseapp.com',
    projectId: projectId || 'demo-carecircle',
    appId: appId || '1:000000000000:web:0000000000000000000000'
  });
  return cachedApp;
}

export function initAppCheck(): AppCheckState {
  const debugToken = import.meta.env.VITE_APPCHECK_DEBUG_TOKEN;
  const hasDebugToken = Boolean(debugToken && debugToken.trim().length > 0);
  if (typeof window !== 'undefined') {
    if (hasDebugToken) {
      window.FIREBASE_APPCHECK_DEBUG_TOKEN = debugToken;
    } else if (import.meta.env.DEV) {
      window.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
    }
  }
  if (!cachedAppCheck && typeof window !== 'undefined') {
    const app = getFirebaseApp();
    try {
      const siteKey = import.meta.env.VITE_RECAPTCHA_SITE_KEY || '6Lc_placeholder_debug_site_key';
      cachedAppCheck = initializeAppCheck(app, {
        provider: new ReCaptchaV3Provider(siteKey),
        isTokenAutoRefreshEnabled: true
      });
    } catch {
      // App Check initialization is non-fatal in offline/local-only mode
    }
  }
  return {
    initialized: cachedAppCheck !== null,
    debugMode: Boolean(hasDebugToken || import.meta.env.DEV),
    hasDebugToken
  };
}

export function getFirebaseAuth(): Auth {
  if (!cachedAuth) {
    cachedAuth = getAuth(getFirebaseApp());
    connectEmulatorsIfConfigured();
  }
  return cachedAuth;
}

export function getFirebaseDb(): Firestore {
  if (!cachedDb) {
    cachedDb = getFirestore(getFirebaseApp());
    connectEmulatorsIfConfigured();
  }
  return cachedDb;
}

export function getFirebaseRemoteConfig(): RemoteConfig {
  if (!cachedRc) {
    cachedRc = getRemoteConfig(getFirebaseApp());
    cachedRc.settings.minimumFetchIntervalMillis = 3600000;
    cachedRc.defaultConfig = {
      cloud_inference_enabled: import.meta.env.VITE_CLOUD_INFERENCE_ENABLED ?? 'true'
    };
  }
  return cachedRc;
}

function connectEmulatorsIfConfigured(): void {
  if (emulatorsConnected) return;
  const fsHost = import.meta.env.VITE_FIRESTORE_EMULATOR_HOST;
  const authHost = import.meta.env.VITE_AUTH_EMULATOR_HOST;
  if (fsHost && cachedDb) {
    const [host, portStr] = fsHost.split(':');
    connectFirestoreEmulator(cachedDb, host || '127.0.0.1', Number(portStr || '8088'));
  }
  if (authHost && cachedAuth) {
    connectAuthEmulator(cachedAuth, authHost.startsWith('http') ? authHost : `http://${authHost}`, {
      disableWarnings: true
    });
  }
  emulatorsConnected = true;
}
