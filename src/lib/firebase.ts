import { initializeApp } from 'firebase/app';
import { 
  getFirestore, 
  collection, 
  doc, 
  onSnapshot, 
  setDoc, 
  deleteDoc, 
  writeBatch,
  getDocs
} from 'firebase/firestore';

const firebaseConfig = {
  projectId: "studious-hue-mw532",
  appId: "1:645074938487:web:622724c4a253b0e5583472",
  apiKey: "AIzaSyBS9EQuftRl2VqTetK9P8hBrRUui46wAws",
  authDomain: "studious-hue-mw532.firebaseapp.com",
  firestoreDatabaseId: "ai-studio-722cb705-7b52-4cf3-9c96-0faa8f4ae5d4",
  storageBucket: "studious-hue-mw532.firebasestorage.app",
  messagingSenderId: "645074938487"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firestore specifying database ID if custom, otherwise default
// Config contains custom db ID: ai-studio-722cb705-7b52-4cf3-9c96-0faa8f4ae5d4
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

const STATUS_COLLECTION = 'contacts_status';

export interface DbStatus {
  id: string; // contactId
  called?: boolean;
  messaged?: boolean;
}

// Subscribe to real-time status updates across all lists
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: null,
      email: null,
      emailVerified: null,
      isAnonymous: null,
      tenantId: null,
      providerInfo: []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Subscribe to real-time status updates across all lists
export function subscribeToStatusUpdates(
  onUpdate: (updates: { called: { [id: string]: boolean }, messaged: { [id: string]: boolean } }) => void
) {
  const collectionRef = collection(db, STATUS_COLLECTION);
  return onSnapshot(collectionRef, (snapshot) => {
    const called: { [id: string]: boolean } = {};
    const messaged: { [id: string]: boolean } = {};
    
    snapshot.forEach((doc) => {
      const data = doc.data();
      const id = doc.id;
      if (data.called) called[id] = true;
      if (data.messaged) messaged[id] = true;
    });
    
    onUpdate({ called, messaged });
  }, (error) => {
    handleFirestoreError(error, OperationType.GET, STATUS_COLLECTION);
  });
}

// Update single contact status in Firestore
export async function updateContactStatus(id: string, updates: { called?: boolean; messaged?: boolean }) {
  const docRef = doc(db, STATUS_COLLECTION, id);
  try {
    await setDoc(docRef, updates, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${STATUS_COLLECTION}/${id}`);
  }
}

// Reset single contact status
export async function resetContactStatus(id: string) {
  const docRef = doc(db, STATUS_COLLECTION, id);
  try {
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${STATUS_COLLECTION}/${id}`);
  }
}

// Reset all progress
export async function resetAllProgress() {
  const collectionRef = collection(db, STATUS_COLLECTION);
  try {
    const snapshot = await getDocs(collectionRef);
    const batch = writeBatch(db);
    snapshot.forEach((d) => {
      batch.delete(d.ref);
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, STATUS_COLLECTION);
  }
}
