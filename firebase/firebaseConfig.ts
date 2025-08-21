import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyBkMBPKEHNedTuX7yDaYHHIfZjqzuPHTY8",
  authDomain: "adv-project-finals.firebaseapp.com",
  projectId: "adv-project-finals",
  storageBucket: "adv-project-finals.appspot.com",
  messagingSenderId: "369612365357",
  appId: "1:369612365357:web:275be877810b371690e2a4"
};

const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

export const auth = getAuth(app);
export const db = getFirestore(app);   // ✅ Firestore now
export const storage = getStorage(app);
