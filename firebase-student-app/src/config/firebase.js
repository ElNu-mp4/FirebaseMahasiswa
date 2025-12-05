import { initializeApp } from 'firebase/app';
import { initializeAuth, getReactNativePersistence } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { MMKV } from 'react-native-mmkv';

const firebaseConfig = {
  apiKey: "AIzaSyBLuQ7b7LDFz3DXnQN5wFk-bzDcmTy4Dpw",
  authDomain: "student-app-expo-52f4d.firebaseapp.com",
  projectId: "student-app-expo-52f4d",
  storageBucket: "student-app-expo-52f4d.firebasestorage.app",
  messagingSenderId: "883661121374",
  appId: "1:883661121374:web:7cf17813efbaccbde551cf"
};

const app = initializeApp(firebaseConfig);
// Use MMKV for Firebase Auth persistence via a tiny adapter that matches the
// AsyncStorage-like interface expected by getReactNativePersistence.
const mmkv = new MMKV();
const MMKVAdapter = {
  getItem: async (key) => {
    try {
      const v = mmkv.getString(key);
      return v ?? null;
    } catch (e) {
      return null;
    }
  },
  setItem: async (key, value) => {
    try {
      mmkv.set(key, value);
    } catch (e) {
      // ignore
    }
  },
  removeItem: async (key) => {
    try {
      mmkv.delete(key);
    } catch (e) {
      // ignore
    }
  },
};

export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(MMKVAdapter),
});
export const db = getFirestore(app);