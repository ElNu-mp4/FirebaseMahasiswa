import { collection, getDocs, query, orderBy } from 'firebase/firestore';
import { db } from '../config/firebase';

export const FirestoreService = {
  // Fetch semua data mahasiswa
  getStudents: async () => {
    try {
      const studentsRef = collection(db, 'students');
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