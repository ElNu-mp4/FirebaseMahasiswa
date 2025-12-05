import { MMKV } from 'react-native-mmkv';

const storage = new MMKV();

export const StorageService = {
  // Simpan user session
  saveUserSession: (user) => {
    try {
      storage.set('userSession', JSON.stringify(user));
      return true;
    } catch (error) {
      console.error('Error saving session:', error);
      return false;
    }
  },

  // Ambil user session
  getUserSession: () => {
    try {
      const session = storage.getString('userSession');
      return session ? JSON.parse(session) : null;
    } catch (error) {
      console.error('Error getting session:', error);
      return null;
    }
  },

  // Hapus user session (logout)
  clearUserSession: () => {
    try {
      storage.delete('userSession');
      return true;
    } catch (error) {
      console.error('Error clearing session:', error);
      return false;
    }
  },

  // Check apakah user sudah login
  isLoggedIn: () => {
    try {
      return storage.contains('userSession');
    } catch (error) {
      console.error('Error checking login:', error);
      return false;
    }
  },
};