import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { auth } from '../config/firebase';
import { StorageService } from './storageService';

export const AuthService = {
  // Register user baru
  register: async (email, password) => {
    try {
      const userCredential = await createUserWithEmailAndPassword(
        auth, 
        email, 
        password
      );
      
      const userData = {
        uid: userCredential.user.uid,
        email: userCredential.user.email,
      };
      
      StorageService.saveUserSession(userData);
      return { success: true, user: userData };
    } catch (error) {
      return { success: false, error: error.message };
    }
  },

  // Login user
  login: async (email, password) => {
    try {
      const userCredential = await signInWithEmailAndPassword(
        auth, 
        email, 
        password
      );
      
      const userData = {
        uid: userCredential.user.uid,
        email: userCredential.user.email,
      };
      
      StorageService.saveUserSession(userData);
      return { success: true, user: userData };
    } catch (error) {
      return { success: false, error: error.message };
    }
  },

  // Logout user
  logout: async () => {
    try {
      await signOut(auth);
      StorageService.clearUserSession();
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  },

  // Get current user dari MMKV
  getCurrentUser: () => {
    return StorageService.getUserSession();
  },
};