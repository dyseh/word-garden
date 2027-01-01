// Run only against the local demo emulators from firebase.json.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { initializeApp, deleteApp } from "firebase/app";
import {
  initializeAuth,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
} from "firebase/auth";
import {
  getFirestore,
  connectFirestoreEmulator,
  doc,
  getDoc,
  setDoc,
  collection,
  getDocs,
} from "firebase/firestore/lite";

function client() {
  const app = initializeApp(
    { projectId: "demo-word-garden", apiKey: "demo-api-key" },
    randomUUID(),
  );
  const auth = initializeAuth(app);
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  const db = getFirestore(app);
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  return { app, auth, db };
}
const owner = client(),
  other = client();
const register = async ({ auth }) =>
  (
    await createUserWithEmailAndPassword(
      auth,
      randomUUID() + "@example.org",
      randomUUID(),
    )
  ).user.uid;
const denied = (promise) =>
  assert.rejects(promise, { code: "permission-denied" });
try {
  const uid = await register(owner);
  const own = doc(owner.db, "families", uid);
  const foreign = doc(other.db, "families", uid);
  const save = {
    revision: 1,
    family: JSON.stringify({ version: 2, profiles: [], gardens: [] }),
  };
  await setDoc(own, save);
  assert.deepEqual((await getDoc(own)).data(), save);
  await denied(getDoc(foreign));
  await register(other);
  await denied(getDoc(foreign));
  await denied(setDoc(foreign, { ...save, revision: 2 }));
  await denied(getDocs(collection(owner.db, "families")));
  await denied(setDoc(own, save));
  await denied(setDoc(own, { ...save, revision: 2, extra: "invalid" }));
  await setDoc(own, { ...save, revision: 2 });
  console.log(
    "Passed: owner read/write, guest and cross-family isolation, listing denied, revision and field restrictions.",
  );
} finally {
  await Promise.all([deleteApp(owner.app), deleteApp(other.app)]);
}
