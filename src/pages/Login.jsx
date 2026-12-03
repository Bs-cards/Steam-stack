import { useState } from 'react';
import { GoogleAuthProvider, createUserWithEmailAndPassword, signInWithEmailAndPassword, signInWithPopup } from 'firebase/auth';
import { auth } from '../lib/firebase';

const MSG = {
  'auth/invalid-credential': 'Correo o contraseña incorrectos.',
  'auth/email-already-in-use': 'Ese correo ya tiene una cuenta. Inicia sesión.',
  'auth/weak-password': 'La contraseña debe tener al menos 6 caracteres.',
  'auth/invalid-email': 'El correo no es válido.',
  'auth/popup-closed-by-user': '',
};

export default function Login() {
  const [mode, setMode] = useState('in');
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (fn) => {
    setBusy(true); setErr('');
    try { await fn(); } catch (e) { setErr(MSG[e.code] ?? 'No se pudo iniciar sesión. Intenta de nuevo.'); }
    setBusy(false);
  };

  return (
    <div className="login panel">
      <div className="brand">
        <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><rect x="4" y="4" width="22" height="7" rx="2" fill="var(--accent)" /><rect x="4" y="12" width="22" height="7" rx="2" fill="var(--accent)" opacity=".65" /><rect x="4" y="20" width="22" height="7" rx="2" fill="var(--accent)" opacity=".35" /></svg>
        <div>STEAM STACK<small>Inventario de la academia</small></div>
      </div>
      <h2 style={{ textAlign: 'center' }}>{mode === 'in' ? 'Iniciar sesión' : 'Crear cuenta'}</h2>
      <form className="login" style={{ margin: 0 }} onSubmit={(e) => { e.preventDefault(); run(() => (mode === 'in' ? signInWithEmailAndPassword : createUserWithEmailAndPassword)(auth, email, pass)); }}>
        <label>Correo<input id="lg-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
        <label>Contraseña<input id="lg-pass" type="password" autoComplete={mode === 'in' ? 'current-password' : 'new-password'} value={pass} onChange={(e) => setPass(e.target.value)} required /></label>
        {err && <div className="err" role="alert">{err}</div>}
        <button className="btn primary" type="submit" disabled={busy}>{mode === 'in' ? 'Entrar' : 'Crear cuenta'}</button>
      </form>
      <button className="btn" disabled={busy} onClick={() => run(() => signInWithPopup(auth, new GoogleAuthProvider()))}>Continuar con Google</button>
      <button className="btn sm" onClick={() => { setMode(mode === 'in' ? 'up' : 'in'); setErr(''); }}>{mode === 'in' ? 'No tengo cuenta' : 'Ya tengo cuenta'}</button>
    </div>
  );
}
