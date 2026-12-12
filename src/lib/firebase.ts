import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    isAnonymous: boolean | undefined;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: auth.currentUser?.uid,
      isAnonymous: auth.currentUser?.isAnonymous,
    },
  };
  return errInfo;
}

let connectionTested = false;

export async function testFirebaseConnection(): Promise<boolean> {
  if (connectionTested) return true;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('the client is offline')) {
      console.warn('Firebase Firestore unreachable while offline.');
    }
    return false;
  }
}

export async function syncPlayerPublicToFirestore(params: {
  username: string;
  displayName: string;
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const path = `playersPublic/${uid}`;
  try {
    const { setDoc, serverTimestamp } = await import('firebase/firestore');
    const cleanUser = params.username.trim().toLowerCase().slice(0, 32) || 'user';
    const cleanName = params.displayName.trim().slice(0, 40) || 'Member';
    await setDoc(
      doc(db, 'playersPublic', uid),
      {
        ownerUid: uid,
        username: cleanUser.length >= 3 ? cleanUser : `${cleanUser}_nz`,
        displayName: cleanName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: false }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncUsernameMarketToFirestore(params: {
  id: string;
  username: string;
  priceIdr: number;
  isListed: boolean;
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const path = `usernameMarket/${params.id}`;
  try {
    const { setDoc, serverTimestamp } = await import('firebase/firestore');
    const cleanUser = params.username.trim().replace(/^@+/, '').toLowerCase().slice(0, 30);
    if (!/^[a-z0-9_]{3,30}$/.test(cleanUser)) return;
    const clampedPrice = Math.min(1_000_000_000, Math.max(1000, Math.floor(params.priceIdr || 1000)));
    await setDoc(
      doc(db, 'usernameMarket', params.id),
      {
        username: cleanUser,
        sellerUid: uid,
        priceIdr: clampedPrice,
        isListed: Boolean(params.isListed),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: false }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export default app;
