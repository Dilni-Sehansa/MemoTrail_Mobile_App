import { initializeApp } from 'firebase/app';
import { initializeAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// @ts-expect-error Firebase TypeScript declarations do not expose this React Native export
import { getReactNativePersistence } from 'firebase/auth';

import AsyncStorage from '@react-native-async-storage/async-storage';

const firebaseConfig = {
  apiKey: "AIzaSyBvDF4GWNQJHTBHv-NV4vuBlWgpv1PMcfI",
  authDomain: "memotrail-9b6bf.firebaseapp.com",
  projectId: "memotrail-9b6bf",
  storageBucket: "memotrail-9b6bf.firebasestorage.app",
  messagingSenderId: "512712397947",
  appId: "1:512712397947:web:96b446525133e40a0a7ede",
  measurementId: "G-46NC7TKMPR"
};

const app = initializeApp(firebaseConfig);

export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(AsyncStorage),
});

export const db = getFirestore(app);