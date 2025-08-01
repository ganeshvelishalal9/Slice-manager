import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getAnalytics } from 'firebase/analytics';

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyATgKuWNRbvOqGnXlCSk_K1zssPt3382fo",
  authDomain: "slice-credit-manager.firebaseapp.com",
  projectId: "slice-credit-manager",
  storageBucket: "slice-credit-manager.firebasestorage.app",
  messagingSenderId: "294658340424",
  appId: "1:294658340424:web:7fb7877b57aeec16d3ca7d",
  measurementId: "G-XKSF1LD28M"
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