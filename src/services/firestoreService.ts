import { 
  collection, 
  doc, 
  setDoc, 
  getDoc, 
  getDocs, 
  updateDoc, 
  deleteDoc, 
  addDoc, 
  onSnapshot, 
  query, 
  where,
  serverTimestamp
} from 'firebase/firestore';
import { firebaseDb } from './firebase';

// Centralized exponential backoff retry policy for transient write errors
const retryWithBackoff = async <T>(fn: () => Promise<T>, maxRetries = 4, initialDelay = 1000): Promise<T> => {
  let attempt = 0;
  while (true) {
    try {
      return await fn();
    } catch (error: any) {
      attempt++;
      if (attempt > maxRetries) {
        throw error;
      }
      const errorMsg = error?.message || String(error);
      const isPermissionDenied = errorMsg.includes('permission-denied') || error?.code === 'permission-denied';
      if (isPermissionDenied) {
        throw error; // Immediate fail on security permission rejections
      }

      const delay = initialDelay * Math.pow(2, attempt - 1); // 1s, 2s, 4s, 8s
      console.warn(`[Firestore Retry] Write failed. Attempt ${attempt}/${maxRetries}. Retrying in ${delay}ms. Error: ${errorMsg}`);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
};

export const firestoreService = {
  // Document Operations
  getDoc: async (coll: string, docId: string) => {
    const docRef = doc(firebaseDb, coll, docId);
    const snap = await getDoc(docRef);
    return snap.exists() ? snap.data() : null;
  },

  setDoc: async (coll: string, docId: string, data: any) => {
    const docRef = doc(firebaseDb, coll, docId);
    return retryWithBackoff(() => setDoc(docRef, { ...data, updatedAt: serverTimestamp() }, { merge: true }));
  },

  addDoc: async (coll: string, data: any) => {
    const collRef = collection(firebaseDb, coll);
    return retryWithBackoff(() => addDoc(collRef, { ...data, createdAt: serverTimestamp() }));
  },

  updateDoc: async (coll: string, docId: string, data: any) => {
    const docRef = doc(firebaseDb, coll, docId);
    return retryWithBackoff(() => updateDoc(docRef, { ...data, updatedAt: serverTimestamp() }));
  },

  deleteDoc: async (coll: string, docId: string) => {
    const docRef = doc(firebaseDb, coll, docId);
    return retryWithBackoff(() => deleteDoc(docRef));
  },

  // Query Operations
  getCollection: async (coll: string) => {
    const collRef = collection(firebaseDb, coll);
    const snap = await getDocs(collRef);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },

  // Real-time Listeners
  listenToCollection: (coll: string, callback: (data: any[]) => void) => {
    const collRef = collection(firebaseDb, coll);
    return onSnapshot(collRef, (snap) => {
      const items = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      callback(items);
    }, (error) => {
      console.error(`Error listening to collection ${coll}:`, error);
    });
  },

  listenToQuery: (coll: string, field: string, operator: any, value: any, callback: (data: any[]) => void) => {
    const q = query(collection(firebaseDb, coll), where(field, operator, value));
    return onSnapshot(q, (snap) => {
      const items = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      callback(items);
    }, (error) => {
      console.error(`Error listening to query in ${coll}:`, error);
    });
  },

  getDocsByQuery: async (coll: string, field: string, operator: any, value: any) => {
    const q = query(collection(firebaseDb, coll), where(field, operator, value));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  }
};
