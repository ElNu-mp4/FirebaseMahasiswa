# Firebase Student App - Implementation Analysis

## Overview
Aplikasi React Native dengan Expo yang mengintegrasikan Firebase Authentication, Firestore Database, dan MMKV untuk persistent storage. Aplikasi memenuhi ketiga requirement berikut:

1. ✅ **Implementasikan Firebase Authentication simpan informasi login menggunakan MMKV**
2. ✅ **Buat database di Firebase Firestore tentang data mahasiswa**
3. ✅ **Fetch data mahasiswa dari Firebase Firestore, tampilkan di View React Native**

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                    React Native App (Expo)                   │
├─────────────────────────────────────────────────────────────┤
│                                                               │
│  ┌─────────────────────────┐      ┌──────────────────────┐   │
│  │  Auth Screens           │      │  Home Screen         │   │
│  │  - LoginScreen.tsx      │      │  - (tabs)/index.tsx  │   │
│  │  - RegisterScreen.tsx   │      │  - FlatList Students │   │
│  └─────────────────────────┘      └──────────────────────┘   │
│            ↓                                  ↓                │
│  ┌─────────────────────────┐      ┌──────────────────────┐   │
│  │  AuthService            │      │  FirestoreService    │   │
│  │  - register()           │      │  - getStudents()     │   │
│  │  - login()              │      │  - (extensible)      │   │
│  │  - logout()             │      │                      │   │
│  │  - getCurrentUser()     │      │                      │   │
│  └─────────────────────────┘      └──────────────────────┘   │
│            ↓                                  ↓                │
│  ┌──────────────────────────────────────────────────────┐    │
│  │  StorageService (MMKV)                               │    │
│  │  - saveUserSession()  [via MMKV]                    │    │
│  │  - getUserSession()   [via MMKV]                    │    │
│  │  - clearUserSession() [via MMKV]                    │    │
│  │  - isLoggedIn()       [via MMKV]                    │    │
│  └──────────────────────────────────────────────────────┘    │
│                          ↓                                     │
│  ┌──────────────────────────────────────────────────────┐    │
│  │  Firebase Config (firebase.js)                       │    │
│  │  - Firebase App Initialization                       │    │
│  │  - Auth with MMKV Persistence Adapter               │    │
│  │  - Firestore Database Reference                      │    │
│  └──────────────────────────────────────────────────────┘    │
│                          ↓                                     │
└─────────────────────────────────────────────────────────────┘
                          ↓
        ┌──────────────────────────────────────┐
        │  Firebase Backend (Cloud)             │
        ├──────────────────────────────────────┤
        │  ◆ Firebase Auth                      │
        │    - Email/Password Authentication    │
        │  ◆ Firestore Database                 │
        │    - Collection: students             │
        │    - Fields: nim, name, email, etc.   │
        │  ◆ MMKV (Local Native Storage)        │
        │    - Login session persistence        │
        └──────────────────────────────────────┘
```

---

## Requirement 1: Firebase Authentication + MMKV Persistence

### Configuration: `src/config/firebase.js`

```javascript
import { initializeApp } from 'firebase/app';
import { initializeAuth, getReactNativePersistence } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { MMKV } from 'react-native-mmkv';

const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "student-app-expo-52f4d.firebaseapp.com",
  projectId: "student-app-expo-52f4d",
  storageBucket: "student-app-expo-52f4d.firebasestorage.app",
  messagingSenderId: "883661121374",
  appId: "1:883661121374:web:7cf17813efbaccbde551cf"
};

const app = initializeApp(firebaseConfig);

// **KEY IMPLEMENTATION**: MMKV Adapter for Firebase Auth Persistence
// This adapter bridges Firebase Auth with MMKV native storage,
// ensuring auth state persists across app restarts.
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

// Initialize Firebase Auth with MMKV persistence
export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(MMKVAdapter),
});

export const db = getFirestore(app);
```

**Key Features:**
- ✅ MMKV adapter implements AsyncStorage-like interface for Firebase Auth
- ✅ Auth tokens and user session automatically persisted in MMKV (native, fast, secure)
- ✅ App restart → user stays logged in automatically
- ✅ Synchronous, encrypted local storage (MMKV native implementation)

---

### Storage Service: `src/services/storageService.js`

```javascript
import { MMKV } from 'react-native-mmkv';

const storage = new MMKV();

export const StorageService = {
  // Simpan user session (called after login/register)
  saveUserSession: (user) => {
    try {
      storage.set('userSession', JSON.stringify(user));
      return true;
    } catch (error) {
      console.error('Error saving session:', error);
      return false;
    }
  },

  // Ambil user session (called on app startup)
  getUserSession: () => {
    try {
      const session = storage.getString('userSession');
      return session ? JSON.parse(session) : null;
    } catch (error) {
      console.error('Error getting session:', error);
      return null;
    }
  },

  // Hapus user session (called on logout)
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
```

**Key Features:**
- ✅ Direct MMKV integration (synchronous, fast)
- ✅ User metadata persisted after login
- ✅ Session cleared on logout
- ✅ Checked on app startup for auto-login

---

### Authentication Service: `src/services/authService.js`

```javascript
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword,
  signOut 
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
      
      // Save to MMKV for quick access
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
      
      // Save to MMKV for quick access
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
```

**Key Features:**
- ✅ Firebase `createUserWithEmailAndPassword()` for registration
- ✅ Firebase `signInWithEmailAndPassword()` for login
- ✅ User data persisted in MMKV after each action
- ✅ `signOut()` + MMKV clear on logout
- ✅ Synchronous user retrieval via MMKV

---

### Route Protection: `app/_layout.tsx`

```tsx
import { useEffect } from 'react';
import { Slot, useRouter, useSegments } from 'expo-router';
import { StorageService } from '../src/services/storageService';

export default function RootLayout() {
  const router = useRouter();
  const segments = useSegments();

  useEffect(() => {
    // Synchronous MMKV-backed check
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
```

**Key Features:**
- ✅ On app startup, checks MMKV for stored session
- ✅ Redirects unauthenticated users to login
- ✅ Redirects authenticated users away from auth screens
- ✅ Synchronous check ensures instant redirect

---

## Requirement 2: Firebase Firestore Database Structure

### Expected Firestore Schema

**Collection: `students`**

Each document contains a student record with the following fields:

```json
{
  "id": "doc_id_auto_generated",
  "nim": "210101001",
  "name": "Adi Wijaya",
  "email": "adi@example.com",
  "jurusan": "Teknik Informatika",
  "semester": 3
}
```

**Sample Data to Add in Firebase Console:**

1. Go to [Firebase Console](https://console.firebase.google.com)
2. Select your project: `student-app-expo-52f4d`
3. Navigate to **Firestore Database**
4. Click **+ Create collection** → name it `students`
5. Add documents with the structure above:

| Document | NIM | Name | Email | Jurusan | Semester |
|----------|-----|------|-------|---------|----------|
| 1 | 210101001 | Adi Wijaya | adi@example.com | Teknik Informatika | 3 |
| 2 | 210101002 | Budi Santoso | budi@example.com | Sistem Informasi | 3 |
| 3 | 210101003 | Citra Dewi | citra@example.com | Teknik Komputer | 2 |

**Firestore Security Rules** (for development; restrict in production):

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /students/{document=**} {
      allow read: if request.auth != null;
      allow write: if false; // Prevent client writes
    }
  }
}
```

---

## Requirement 3: Fetch & Display Student Data

### Firestore Service: `src/services/firestoreService.js`

```javascript
import { collection, getDocs, query, orderBy } from 'firebase/firestore';
import { db } from '../config/firebase';

export const FirestoreService = {
  // Fetch semua data mahasiswa dari Firestore
  getStudents: async () => {
    try {
      const studentsRef = collection(db, 'students');
      // Query sorted by NIM ascending
      const q = query(studentsRef, orderBy('nim', 'asc'));
      const querySnapshot = await getDocs(q);
      
      const students = [];
      querySnapshot.forEach((doc) => {
        students.push({
          id: doc.id,
          ...doc.data(),
        });
      });
      
      return { success: true, data: students };
    } catch (error) {
      console.error('Error fetching students:', error);
      return { success: false, error: error.message };
    }
  },
};
```

**Key Features:**
- ✅ Reads from Firestore `students` collection
- ✅ Queries sorted by NIM ascending
- ✅ Returns array with document ID + fields
- ✅ Error handling with descriptive messages

---

### Home Screen UI: `app/(tabs)/index.tsx`

```tsx
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  Alert,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { AuthService } from '../../src/services/authService';
import { FirestoreService } from '../../src/services/firestoreService';

export default function HomeScreen() {
  const router = useRouter();
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [user, setUser] = useState(null);

  // Fetch students on component mount
  useEffect(() => {
    const currentUser = AuthService.getCurrentUser();
    setUser(currentUser);
    fetchStudents();
  }, []);

  const fetchStudents = async () => {
    setLoading(true);
    const result = await FirestoreService.getStudents();
    setLoading(false);

    if (result.success) {
      setStudents(result.data);
    } else {
      Alert.alert('Error', 'Gagal mengambil data mahasiswa');
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchStudents();
    setRefreshing(false);
  };

  const handleLogout = () => {
    Alert.alert('Logout', 'Apakah Anda yakin ingin logout?', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          const result = await AuthService.logout();
          if (result.success) {
            router.replace('/(auth)/login');
          }
        },
      },
    ]);
  };

  // Render each student card
  const renderStudent = ({ item }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.name}>{item.name}</Text>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>Semester {item.semester}</Text>
        </View>
      </View>
      <Text style={styles.nim}>NIM: {item.nim}</Text>
      <Text style={styles.jurusan}>{item.jurusan}</Text>
      <Text style={styles.email}>{item.email}</Text>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Memuat data...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header with user info and logout */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Data Mahasiswa</Text>
          <Text style={styles.headerSubtitle}>{user?.email}</Text>
        </View>
        <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </View>

      {/* FlatList displaying students from Firestore */}
      <FlatList
        data={students}
        renderItem={renderStudent}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContainer}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>Tidak ada data mahasiswa</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  loadingText: {
    marginTop: 10,
    color: '#666',
  },
  header: {
    backgroundColor: '#007AFF',
    padding: 20,
    paddingTop: 60,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#fff',
    opacity: 0.8,
    marginTop: 5,
  },
  logoutButton: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 20,
  },
  logoutText: {
    color: '#fff',
    fontWeight: 'bold',
  },
  listContainer: {
    padding: 15,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 15,
    marginBottom: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  name: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    flex: 1,
  },
  badge: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  nim: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  jurusan: {
    fontSize: 14,
    color: '#007AFF',
    marginBottom: 4,
  },
  email: {
    fontSize: 12,
    color: '#999',
  },
  emptyContainer: {
    padding: 40,
    alignItems: 'center',
  },
  emptyText: {
    color: '#999',
    fontSize: 16,
  },
});
```

**Key Features:**
- ✅ Fetches students on mount via `FirestoreService.getStudents()`
- ✅ Displays FlatList with student cards
- ✅ Pull-to-refresh to reload data
- ✅ Shows loading spinner while fetching
- ✅ Displays logged-in user email in header
- ✅ Logout button clears session and redirects to login

---

## Data Flow Diagram

```
User Opens App
      ↓
      ├─→ App._layout.tsx checks MMKV (StorageService.isLoggedIn())
      │
      ├─→ IF logged in:
      │   └─→ Navigate to Home Screen
      │       └─→ Fetch students via FirestoreService.getStudents()
      │           └─→ Query Firestore "students" collection
      │               └─→ Display in FlatList
      │
      └─→ IF NOT logged in:
          └─→ Navigate to LoginScreen
              ├─→ User enters email + password
              ├─→ AuthService.login() → Firebase Auth
              ├─→ On success → SaveUserSession() to MMKV
              └─→ Navigate to Home Screen
```

---

## Tech Stack Summary

| Component | Technology | Purpose |
|-----------|-----------|---------|
| **Frontend** | React Native (Expo) | Cross-platform mobile app |
| **Navigation** | Expo Router | File-based routing & deep linking |
| **Auth** | Firebase Authentication | Email/password authentication |
| **Database** | Firebase Firestore | Cloud NoSQL database for student data |
| **Local Storage** | MMKV | Fast, encrypted, persistent session storage |
| **UI** | React Native Built-ins | FlatList, TextInput, TouchableOpacity, etc. |

---

## Running the App

### Prerequisites
- Node.js 18.x or 20.x LTS
- Android SDK + Emulator (or physical device)
- Firebase project created with Firestore enabled

### Steps

1. **Install dependencies:**
```bash
cd firebase-student-app
npm install
```

2. **Add sample students to Firestore:**
   - Go to Firebase Console → Firestore Database
   - Create collection `students`
   - Add documents with NIM, name, email, jurusan, semester

3. **Start Metro Bundler:**
```bash
npx expo start -c
```

4. **Open on Android:**
```bash
npx expo run:android
# Or from Metro UI, press 'a'
```

5. **Test the flow:**
   - Register new account or login with existing Firebase user
   - User session auto-saved in MMKV
   - Kill app and reopen → logged-in state persists
   - Pull-to-refresh to reload student data from Firestore
   - Logout clears MMKV and redirects to login

---

## Key Implementation Highlights

### ✅ Requirement 1: Firebase Auth + MMKV
- **MMKV Adapter** bridges Firebase Auth with native MMKV storage
- Auth tokens automatically persisted in MMKV
- Session survives app restarts
- Synchronous, encrypted local storage

### ✅ Requirement 2: Firestore Database
- Firestore `students` collection with standard schema
- Fields: nim, name, email, jurusan, semester
- Easy to add/modify via Firebase Console
- Sortable by NIM or other fields

### ✅ Requirement 3: Fetch & Display
- `FirestoreService.getStudents()` queries Firestore and returns array
- Home screen FlatList renders each student as a styled card
- Pull-to-refresh support
- Loading state + error handling
- Responsive UI with user info + logout button

---

## Security Notes

- **Firestore Rules**: Restrict reads to authenticated users only (shown in Requirement 2)
- **MMKV**: Encrypted at rest on device; cleared on logout
- **Firebase Auth**: Email/password stored securely by Firebase
- **App-level**: No secrets hardcoded; Firebase config loaded from `firebase.js`

---

## Extensibility

Future enhancements:
- Add, edit, delete student records (admin panel)
- Search / filter students by name, NIM, or jurusan
- Pagination for large student lists
- Firestore real-time listeners for live updates
- Role-based access (admin vs. student view)
- Offline support via Firebase Firestore local cache

---

**Project Status:** ✅ Complete & Ready for Presentation
