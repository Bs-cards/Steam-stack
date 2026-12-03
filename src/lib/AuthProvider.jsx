import { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db } from './firebase';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [state, setState] = useState({ loading: true, user: null, role: 'staff' });

  useEffect(() => onAuthStateChanged(auth, async (user) => {
    if (!user) return setState({ loading: false, user: null, role: 'staff' });
    let role = 'staff';
    try {
      const ref = doc(db, 'users', user.uid);
      const snap = await getDoc(ref);
      if (snap.exists()) role = snap.data().role || 'staff';
      else await setDoc(ref, { email: user.email, name: user.displayName || '', role: 'staff', createdAt: Date.now() });
    } catch (e) { /* si falla, se queda como staff */ }
    setState({ loading: false, user, role });
  }), []);

  return <Ctx.Provider value={state}>{children}</Ctx.Provider>;
}
