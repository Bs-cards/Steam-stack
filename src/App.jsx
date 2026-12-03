import { useEffect, useRef, useState } from 'react';
import { signOut } from 'firebase/auth';
import { auth } from './lib/firebase';
import { useAuth } from './lib/AuthProvider';
import { DataProvider, useData } from './lib/DataProvider';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Inventory from './pages/Inventory';
import Movements from './pages/Movements';
import Sales from './pages/Sales';
import Assistant from './pages/Assistant';
import Projects from './pages/Projects';

const NAV = [['dashboard', 'Panel'], ['inventario', 'Inventario'], ['movimientos', 'Movimientos'], ['ventas', 'Ventas'], ['ia', 'Asistente IA'], ['proyectos', 'Proyectos STEAM']];

function Shell() {
  const { user, role } = useAuth();
  const { data, stats, loading, error, actions } = useData();
  const [view, setView] = useState(() => (NAV.some((n) => n[0] === location.hash.slice(1)) ? location.hash.slice(1) : 'dashboard'));
  const [toast, setToast] = useState('');
  const timer = useRef(null);
  const say = (m) => { setToast(m); clearTimeout(timer.current); timer.current = setTimeout(() => setToast(''), 3000); };
  const go = (v) => { setView(v); location.hash = v; window.scrollTo(0, 0); };

  useEffect(() => {
    const f = () => { const h = location.hash.slice(1); if (NAV.some((n) => n[0] === h)) setView(h); };
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);

  const alerts = stats.status.bajo + stats.status.agotado;
  const props = { data, st: stats, actions, say, go, isAdmin: role === 'admin' };
  const page = { dashboard: Dashboard, inventario: Inventory, movimientos: Movements, ventas: Sales, ia: Assistant, proyectos: Projects }[view];
  const Page = page;

  return (
    <div className="app">
      <nav className="side" aria-label="Principal">
        <div className="brand">
          <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><rect x="4" y="4" width="22" height="7" rx="2" fill="var(--accent)" /><rect x="4" y="12" width="22" height="7" rx="2" fill="var(--accent)" opacity=".65" /><rect x="4" y="20" width="22" height="7" rx="2" fill="var(--accent)" opacity=".35" /></svg>
          <div>STEAM STACK<small>Inventario de la academia</small></div>
        </div>
        {NAV.map(([k, l]) => (
          <button key={k} className="navbtn" aria-current={view === k ? 'page' : undefined} onClick={() => go(k)}>
            {l}{k === 'dashboard' && alerts > 0 && <span className="badge" title="Productos con stock bajo o agotados">{alerts}</span>}
          </button>
        ))}
        <div className="sidefoot">
          <span>{user.email}{role === 'admin' ? ' · admin' : ''}</span>
          {!loading && !data.products.length && <button className="btn sm" onClick={async () => { try { await actions.seedDemo(); say('Datos de ejemplo cargados'); } catch (e) { say(e.message); } }}>Cargar datos de ejemplo</button>}
          <button className="btn sm" onClick={() => signOut(auth)}>Cerrar sesión</button>
        </div>
      </nav>
      <main>
        {error && <div className="panel err">Error de Firestore: {error}</div>}
        {loading ? <div className="empty">Cargando inventario…</div> : <Page {...props} />}
      </main>
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

export default function App() {
  const { loading, user } = useAuth();
  if (loading) return <div className="empty">Cargando…</div>;
  if (!user) return <Login />;
  return <DataProvider><Shell /></DataProvider>;
}
