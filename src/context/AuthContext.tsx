import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { auth, db } from '../firebase';
import { onAuthStateChanged, signInWithPopup, GoogleAuthProvider, signOut, signInAnonymously } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { User, UserRole } from '../types';
import { logAction } from '../lib/utils';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: () => Promise<void>;
  loginAsMock: (role: UserRole) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        try {
          const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
          if (userDoc.exists()) {
            setUser({ uid: firebaseUser.uid, ...userDoc.data(), photoURL: firebaseUser.photoURL || undefined } as User);
          } else {
            // Create new user if doesn't exist
            const newUser: User = {
              uid: firebaseUser.uid,
              name: firebaseUser.isAnonymous ? 'Guest User' : (firebaseUser.displayName || 'New User'),
              email: firebaseUser.email || (firebaseUser.isAnonymous ? 'guest@example.com' : ''),
              role: firebaseUser.email === 'sathishjaya0284@gmail.com' ? 'admin' : 'customer',
              photoURL: firebaseUser.photoURL || undefined,
              createdAt: new Date().toISOString()
            };
            await setDoc(doc(db, 'users', firebaseUser.uid), {
              uid: firebaseUser.uid,
              name: newUser.name,
              email: newUser.email,
              role: newUser.role,
              photoURL: newUser.photoURL || null,
              createdAt: serverTimestamp()
            });
            await logAction(newUser, 'User Registration', `New ${newUser.role} account created`);
            setUser(newUser);
          }
        } catch (error) {
          console.error("Error fetching user data", error);
        }
      } else {
        setUser(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const login = async () => {
    const provider = new GoogleAuthProvider();
    const { user: firebaseUser } = await signInWithPopup(auth, provider);
    
    // Fetch user doc to log with name
    const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
    if (userDoc.exists()) {
      const userData = userDoc.data() as User;
      await logAction(userData, 'User Login', 'Logged in via Google');
    }
  };

  const loginAsMock = async (role: UserRole) => {
    try {
      const { user: firebaseUser } = await signInAnonymously(auth);
      
      const userData = {
        uid: firebaseUser.uid,
        name: `Mock ${role.charAt(0).toUpperCase() + role.slice(1)}`,
        email: `${role}@example.com`,
        role: role,
        photoURL: null,
        createdAt: new Date().toISOString() // Placeholder for logAction
      } as User;

      // Update or create the user document with the requested role
      await setDoc(doc(db, 'users', firebaseUser.uid), {
        uid: firebaseUser.uid,
        name: userData.name,
        email: userData.email,
        role: userData.role,
        photoURL: userData.photoURL || null,
        createdAt: serverTimestamp()
      }, { merge: true });

      await logAction(userData, 'Mock Login', `Logged in as ${role}`);

      // The onAuthStateChanged listener will handle setting the user state
    } catch (error) {
      console.error("Mock login failed", error);
      throw error;
    }
  };

  const logout = async () => {
    if (user) {
      await logAction(user, 'User Logout', 'Logged out of session');
    }
    if (user?.uid.startsWith('mock-')) {
      setUser(null);
      return;
    }
    await signOut(auth);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, loginAsMock, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
