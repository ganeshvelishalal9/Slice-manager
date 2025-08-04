import React, { createContext, useContext, useEffect, useState } from 'react';
import { 
  User as FirebaseUser,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from 'firebase/auth';
import { auth, db } from '../firebase';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { User } from '../types';

interface AuthContextType {
  currentUser: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string, name: string) => Promise<void>;
  logout: () => Promise<void>;
  switchRole: (role: 'lender' | 'borrower') => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  async function signup(email: string, password: string, name: string) {
    const { user } = await createUserWithEmailAndPassword(auth, email, password);
    
    const userData: User = {
      id: user.uid,
      email: user.email!,
      name,
      role: 'lender', // Default role, but user can switch
      currentRole: 'lender', // Start with lender role
      createdAt: new Date(),
    };

    await setDoc(doc(db, 'users', user.uid), userData);
    setCurrentUser(userData);
  }

  async function login(email: string, password: string) {
    const { user } = await signInWithEmailAndPassword(auth, email, password);
    const userDoc = await getDoc(doc(db, 'users', user.uid));
    
    if (userDoc.exists()) {
      const userData = userDoc.data() as User;
      // If currentRole doesn't exist (for existing users), set it to their original role
      if (!userData.currentRole) {
        userData.currentRole = userData.role;
        await updateDoc(doc(db, 'users', user.uid), { currentRole: userData.role });
      }
      setCurrentUser(userData);
    }
  }

  async function logout() {
    await signOut(auth);
    setCurrentUser(null);
  }

  async function switchRole(role: 'lender' | 'borrower') {
    if (!currentUser) return;
    
    const updatedUser = { ...currentUser, currentRole: role };
    setCurrentUser(updatedUser);
    
    // Update in Firestore
    await updateDoc(doc(db, 'users', currentUser.id), { currentRole: role });
  }

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser: FirebaseUser | null) => {
      if (firebaseUser) {
        const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
        if (userDoc.exists()) {
          const userData = userDoc.data() as User;
          // If currentRole doesn't exist (for existing users), set it to their original role
          if (!userData.currentRole) {
            userData.currentRole = userData.role;
            await updateDoc(doc(db, 'users', firebaseUser.uid), { currentRole: userData.role });
          }
          setCurrentUser(userData);
        }
      } else {
        setCurrentUser(null);
      }
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const value = {
    currentUser,
    loading,
    login,
    signup,
    logout,
    switchRole
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
} 