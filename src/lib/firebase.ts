import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseAppletConfig from '../../firebase-applet-config.json';

const env = import.meta.env;
const cleanEnv = (value: string | undefined): string =>
  (value ?? '').trim().replace(/^['"]|['"]$/g, '');

const firebaseConfig = {
  apiKey: cleanEnv(env.VITE_FIREBASE_API_KEY) || firebaseAppletConfig.apiKey,
  authDomain: cleanEnv(env.VITE_FIREBASE_AUTH_DOMAIN) || firebaseAppletConfig.authDomain,
  projectId: cleanEnv(env.VITE_FIREBASE_PROJECT_ID) || firebaseAppletConfig.projectId,
  storageBucket: cleanEnv(env.VITE_FIREBASE_STORAGE_BUCKET) || firebaseAppletConfig.storageBucket,
  messagingSenderId:
    cleanEnv(env.VITE_FIREBASE_MESSAGING_SENDER_ID) || firebaseAppletConfig.messagingSenderId,
  appId: cleanEnv(env.VITE_FIREBASE_APP_ID) || firebaseAppletConfig.appId,
  firestoreDatabaseId:
    cleanEnv(env.VITE_FIREBASE_FIRESTORE_DATABASE_ID) || firebaseAppletConfig.firestoreDatabaseId,
};

const app = initializeApp(firebaseConfig);

// Pass the dedicated databaseId explicitly so the app connects to the isolated database.
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIRESTORE_DATABASE_ID = firebaseConfig.firestoreDatabaseId;
export const BOOTSTRAPPED_ADMIN_EMAIL = 'buocngoat2020@gmail.com';

let connectionTested = false;
export async function testConnection(): Promise<{ ok: boolean; offline: boolean }> {
  if (connectionTested) return { ok: true, offline: false };
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'systemSettings', 'global'));
    return { ok: true, offline: false };
  } catch (error) {
    if (error instanceof Error && error.message.toLowerCase().includes('client is offline')) {
      console.error('Không thể kết nối tới Firestore. Vui lòng kiểm tra cấu hình Firebase.');
      return { ok: false, offline: true };
    }
    return { ok: true, offline: false };
  }
}
