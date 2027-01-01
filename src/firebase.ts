import { initializeApp } from "firebase/app";
import {
  initializeAuth,
  indexedDBLocalPersistence,
  browserLocalPersistence,
  connectAuthEmulator,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
} from "firebase/auth";
import {
  getFirestore,
  connectFirestoreEmulator,
  doc,
  getDoc,
  runTransaction,
} from "firebase/firestore/lite";
import {
  CONFLICT,
  decodeCloud,
  encodeCloud,
  SaveError,
  type Save,
} from "./cloudSave";

// A demo build must never fall through to a real project, or vice versa.
const demo =
  import.meta.env.DEV && import.meta.env.VITE_FIREBASE_EMULATORS === "true";
const config = demo
  ? {
      projectId: "demo-word-garden",
      apiKey: "demo-api-key",
      appId: "demo-word-garden",
    }
  : {
      projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
      apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
      appId: import.meta.env.VITE_FIREBASE_APP_ID,
    };

export type Account = { uid: string; email: string };
export const configured = Boolean(
  config.projectId && config.apiKey && config.appId,
);
export const canSignIn = configured && window.isSecureContext;
export const accountKey = (uid: string) =>
  `word-garden-cloud-v1:${config.projectId}:${uid}`;

function setup() {
  const app = initializeApp(config);
  // Password-only auth avoids popup/redirect iframes in the APK.
  const auth = initializeAuth(app, {
    persistence: [indexedDBLocalPersistence, browserLocalPersistence],
  });
  const db = getFirestore(app);
  if (demo) {
    connectAuthEmulator(auth, "http://127.0.0.1:9099", {
      disableWarnings: true,
    });
    connectFirestoreEmulator(db, "127.0.0.1", 8080);
  }
  return { auth, db };
}
const client = canSignIn ? setup() : null;
export function watchAccount(change: (account: Account | null) => void) {
  if (!client) {
    change(null);
    return;
  }
  return onAuthStateChanged(client.auth, (user) => {
    change(user ? { uid: user.uid, email: user.email ?? "" } : null);
  });
}
export async function authenticate(
  mode: "register" | "login" | "reset",
  email: string,
  password: string,
) {
  if (!client) throw new SaveError("Family sign-in is not set up.");
  const { auth } = client;
  if (mode === "reset") {
    try {
      await sendPasswordResetEmail(auth, email);
    } catch (error) {
      if ((error as { code?: string }).code !== "auth/user-not-found")
        throw error;
    }
    return;
  }
  if (mode === "register")
    await createUserWithEmailAndPassword(auth, email, password);
  else await signInWithEmailAndPassword(auth, email, password);
}
export async function logout() {
  if (client) await signOut(client.auth);
}
function familyDoc(uid: string) {
  if (!client || client.auth.currentUser?.uid !== uid)
    throw new SaveError("Please sign in again.");
  return doc(client.db, "families", uid);
}
export async function fetchFamily(uid: string) {
  const snap = await getDoc(familyDoc(uid));
  return snap.exists() ? decodeCloud(snap.data()) : undefined;
}
export async function pushFamily(uid: string, save: Save) {
  const ref = familyDoc(uid);
  const next = encodeCloud(save);
  return runTransaction(ref.firestore, async (tx) => {
    const snapshot = await tx.get(ref);
    const current = snapshot.exists()
      ? decodeCloud(snapshot.data())
      : undefined;
    if (current && JSON.stringify(current.family) === next.family)
      return current.revision;
    if ((current?.revision ?? 0) !== save.revision)
      throw new SaveError(CONFLICT);
    tx.set(ref, next);
    return next.revision;
  });
}
