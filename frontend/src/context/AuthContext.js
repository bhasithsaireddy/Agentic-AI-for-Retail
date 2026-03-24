import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  signOut,
  onAuthStateChanged,
} from 'firebase/auth';
import axios from 'axios';
import { API_BASE } from '../config';

const firebaseConfig = {
  apiKey: "AIzaSyAN3y6tcuOKLcBaO91UNec_mEeL6mDArpk",
  authDomain: "edulink-social.firebaseapp.com",
  projectId: "edulink-social",
  storageBucket: "edulink-social.firebasestorage.app",
  messagingSenderId: "215416106427",
  appId: "1:215416106427:web:54347fb7b95362fd09689e",
  measurementId: "G-901G532KQ2",
};

const firebaseApp = initializeApp(firebaseConfig);
export const firebaseAuth = getAuth(firebaseApp);
const googleProvider = new GoogleAuthProvider();

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const interceptorRef = useRef(null);

  useEffect(() => {
    interceptorRef.current = axios.interceptors.request.use(async (config) => {
      const currentUser = firebaseAuth.currentUser;
      if (currentUser) {
        const token = await currentUser.getIdToken();
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    });
    return () => axios.interceptors.request.eject(interceptorRef.current);
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(firebaseAuth, async (firebaseUser) => {
      if (firebaseUser) {
        try {
          const idToken = await firebaseUser.getIdToken();
          const { data } = await axios.post(
            `${API_BASE}/api/auth/firebase`,
            { id_token: idToken },
            { headers: { Authorization: `Bearer ${idToken}` } }
          );
          setUser(data.user);
        } catch {
          setUser({
            email: firebaseUser.email,
            username: firebaseUser.displayName || firebaseUser.email.split('@')[0],
            avatar_emoji: '🧑',
          });
        }
      } else {
        setUser(null);
      }
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const loginWithGoogle = () => signInWithPopup(firebaseAuth, googleProvider);

  const loginWithEmail = (email, password) =>
    signInWithEmailAndPassword(firebaseAuth, email, password);

  const registerWithEmail = async (email, password, displayName) => {
    const { user: fUser } = await createUserWithEmailAndPassword(firebaseAuth, email, password);
    await updateProfile(fUser, { displayName });
    return fUser;
  };

  const logout = () => signOut(firebaseAuth);

  return (
    <AuthContext.Provider value={{ user, loading, loginWithGoogle, loginWithEmail, registerWithEmail, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};

