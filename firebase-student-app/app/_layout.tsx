import { useEffect } from 'react';
import { Slot, useRouter, useSegments } from 'expo-router';
import { StorageService } from '../src/services/storageService';

export default function RootLayout() {
  const router = useRouter();
  const segments = useSegments();

  useEffect(() => {
    // Synchronous MMKV-backed check (MMKV is available natively in this project)
    const isLoggedIn = StorageService.isLoggedIn();
    const inAuthGroup = segments[0] === '(auth)';

    if (!isLoggedIn && !inAuthGroup) {
      // Redirect to login if not authenticated
      router.replace('/(auth)/login');
    } else if (isLoggedIn && inAuthGroup) {
      // Redirect to home if already authenticated
      router.replace('/(tabs)');
    }
  }, [segments]);

  return <Slot />;
}