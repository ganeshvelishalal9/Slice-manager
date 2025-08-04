import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getAnalytics } from 'firebase/analytics';

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyARLLelWa_rv2ydea3ZYBBEfUzmxJSdiD4",
  authDomain: "slice-f6d92.firebaseapp.com",
  projectId: "slice-f6d92",
  storageBucket: "slice-f6d92.firebasestorage.app",
  messagingSenderId: "817645471992",
  appId: "1:817645471992:web:2d01881ed3e7dd6d7f530d",
  measurementId: "G-0RTM1011T9"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase Authentication and get a reference to the service
export const auth = getAuth(app);

// Initialize Cloud Firestore and get a reference to the service
export const db = getFirestore(app);

// Initialize Analytics (optional)
export const analytics = getAnalytics(app);

export default app; 