import { initializeApp, getApps, getApp } from 'firebase/app';
// @ts-ignore
import { initializeAuth, getReactNativePersistence, getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID
};

// Validate that essential environment variables are defined.
const missingKeys = Object.entries(firebaseConfig)
  .filter(([_, value]) => !value)
  .map(([key]) => key);

if (missingKeys.length > 0) {
  console.warn(
    `[Firebase Config Warning]: The following environment variables are missing from your configuration: ${missingKeys.join(', ')}. Please setup your .env config file.`
  );
}

let firebaseApp: any;
let firebaseAuth: any;
let firebaseDb: any;

try {
  const isFirstInit = getApps().length === 0;
  firebaseApp = isFirstInit ? initializeApp(firebaseConfig) : getApp();
  
  if (isFirstInit) {
    firebaseAuth = initializeAuth(firebaseApp, {
      persistence: getReactNativePersistence(AsyncStorage)
    });
  } else {
    firebaseAuth = getAuth(firebaseApp);
  }
} catch (error) {
  try {
    firebaseApp = getApp();
    firebaseAuth = getAuth(firebaseApp);
  } catch (err) {
    console.error("Firebase auth initialization failed:", err);
  }
}

try {
  firebaseDb = getFirestore(firebaseApp);
  console.log("Firestore initialized successfully in Production Mode");
} catch (error) {
  console.error("Firestore initialization failed:", error);
}

export { firebaseApp, firebaseAuth, firebaseDb };
export default firebaseConfig;
